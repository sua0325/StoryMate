import { z } from "zod";
import { prisma } from "@/lib/db";
import { generateJson } from "@/lib/llm";
import { str } from "@/lib/schemas";
import type { Memory } from "@/lib/memoryTypes";

export const MemoryInput = z.object({
  who: z.string().trim().max(300).default(""),
  time: z.string().trim().max(300).default(""),
  place: z.string().trim().max(300).default(""),
  what: z.string().trim().min(1, "'무엇을' 항목을 입력하세요.").max(300),
  why: z.string().trim().max(300).default(""),
  how: z.string().trim().max(300).default(""),
  isMajor: z.boolean().default(false),
  eventTitle: z.string().trim().max(100).default(""),
  eventDesc: z.string().trim().max(400).default(""),
});

export const toMemory = (m: Memory): Memory => ({
  id: m.id, turn: m.turn, who: m.who, time: m.time, place: m.place, what: m.what, why: m.why, how: m.how,
  isMajor: m.isMajor, eventTitle: m.eventTitle, eventDesc: m.eventDesc,
});

const SYS = `당신은 롤플레이 이야기의 기록관입니다. 한 턴(사용자 메시지 1개와 캐릭터 응답 1개)의 대화를 육하원칙으로 정확히 정리합니다.
- 대화에 실제로 나온 사실만 적습니다. 추측하거나 새로 지어내지 마세요.
- 값은 모두 한국어 한 문장(60자 이내)입니다. 명시되지 않은 항목은 직전 기록에서 이어지는 값을 쓰거나 "불명"이라고 적습니다.
- isMajor는 관계 변화, 비밀 공개, 약속, 장소 이동, 갈등 발생, 중요한 결정처럼 이야기 흐름이 바뀐 턴만 true입니다. 일상 대화는 false입니다.
- isMajor가 true이면 eventTitle(15자 이내)과 eventDesc(한두 문장)를 채우고, false이면 빈 문자열입니다.
다음 키를 가진 JSON 객체 하나를 출력하세요: who, time, place, what, why, how, isMajor, eventTitle, eventDesc`;

/** 가장 최근 응답 1턴을 5W1H로 정리해 저장한다. force=true면 같은 턴을 다시 만든다. */
export async function extractLatest(conversationId: string, userId: string, force = false): Promise<{ memory: Memory | null; removedId: string | null }> {
  const conv = await prisma.conversation.findFirst({ where: { id: conversationId, userId }, include: { character: { select: { name: true } } } });
  if (!conv) return { memory: null, removedId: null };
  const user = await prisma.user.findUnique({ where: { id: userId }, select: { name: true } });
  const userName = user?.name || "사용자";

  const msgs = await prisma.message.findMany({ where: { conversationId }, orderBy: { createdAt: "asc" } });
  let ai = -1;
  for (let i = msgs.length - 1; i >= 0; i--) if (msgs[i].role === "assistant") { ai = i; break; }
  if (ai < 1 || msgs[ai - 1].role !== "user") return { memory: null, removedId: null };
  const aMsg = msgs[ai];
  const uMsg = msgs[ai - 1];

  const existing = await prisma.memoryEntry.findUnique({ where: { messageId: aMsg.id } });
  if (existing && !force) return { memory: toMemory(existing), removedId: null };
  let removedId: string | null = null;
  if (existing) { await prisma.memoryEntry.delete({ where: { id: existing.id } }); removedId = existing.id; }

  const turn = msgs.slice(0, ai).filter((m) => m.role === "user").length;
  const prev = await prisma.memoryEntry.findMany({ where: { conversationId, turn: { lt: turn } }, orderBy: { turn: "desc" }, take: 6 });
  const prevText = prev.reverse().map((m) => `[턴 ${m.turn}] 누가:${m.who} / 언제:${m.time} / 어디서:${m.place} / 무엇을:${m.what}`).join("\n") || "(없음)";

  const raw = await generateJson(
    SYS,
    `사용자 이름: ${userName}\n캐릭터 이름: ${conv.character.name}\n\n[직전 기록]\n${prevText}\n\n[이번 턴]\n사용자: ${uMsg.content.slice(0, 3000)}\n캐릭터: ${aMsg.content.slice(0, 3000)}`
  );
  const o = (raw && typeof raw === "object" ? raw : {}) as Record<string, unknown>;
  const major = o.isMajor === true || o.isMajor === "true";
  const what = str(o.what, 300) || uMsg.content.slice(0, 60);

  try {
    const created = await prisma.memoryEntry.create({
      data: {
        conversationId, messageId: aMsg.id, turn,
        who: str(o.who, 300) || `${userName}, ${conv.character.name}`,
        time: str(o.time, 300) || "불명",
        place: str(o.place, 300) || "불명",
        what,
        why: str(o.why, 300) || "불명",
        how: str(o.how, 300) || "불명",
        isMajor: major,
        eventTitle: major ? str(o.eventTitle, 100) || what.slice(0, 20) : "",
        eventDesc: major ? str(o.eventDesc, 400) || what : "",
      },
    });
    return { memory: toMemory(created), removedId };
  } catch {
    // 동시에 만들어진 경우(중복): 이미 저장된 것을 돌려준다
    const dup = await prisma.memoryEntry.findUnique({ where: { messageId: aMsg.id } });
    return { memory: dup ? toMemory(dup) : null, removedId };
  }
}
