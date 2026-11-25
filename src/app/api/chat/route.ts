import { z } from "zod";
import { prisma } from "@/lib/db";
import { AuthError, getUser } from "@/lib/auth";
import { LlmError, streamChat } from "@/lib/llm";
import { buildSystemPrompt, trimHistory } from "@/lib/prompt";
import { normalizePlot, normalizeProfile, normalizeWorld } from "@/lib/schemas";

export const maxDuration = 60;
const Body = z.object({ conversationId: z.string(), content: z.string().trim().min(1).max(4000) });

export async function POST(req: Request) {
    let user;
  try {
    user = await getUser();
  } catch (e) {
    if (e instanceof AuthError) return new Response("로그인이 필요합니다.", { status: 401 });
    throw e;
  }
  const parsed = Body.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return new Response("메시지를 입력하세요.", { status: 400 });
  const { conversationId, content } = parsed.data;

  // 권한 검증: 본인 대화만 접근 가능
  const conv = await prisma.conversation.findFirst({
    where: { id: conversationId, userId: user.id },
    include: { character: true, world: true, plot: true },
  });
  if (!conv) return new Response("대화를 찾을 수 없습니다.", { status: 404 });

  const link = conv.plotId
    ? await prisma.plotCharacter.findUnique({ where: { plotId_characterId: { plotId: conv.plotId, characterId: conv.characterId } } })
    : null;

  await prisma.message.create({ data: { conversationId, role: "user", content } });
  if (conv.title === "새 대화") {
    await prisma.conversation.update({ where: { id: conversationId }, data: { title: content.replace(/\s+/g, " ").slice(0, 24) } });
  }
  const [history, memories] = await Promise.all([
    prisma.message.findMany({ where: { conversationId }, orderBy: { createdAt: "asc" } }),
    prisma.memoryEntry.findMany({ where: { conversationId }, orderBy: [{ turn: "asc" }, { createdAt: "asc" }] }),
  ]);

  const system = buildSystemPrompt({
    userName: user.name ?? "사용자",
    character: { name: conv.character.name, tagline: conv.character.tagline, profile: normalizeProfile(conv.character.profile) },
    world: conv.world ? { name: conv.world.name, data: normalizeWorld(conv.world.data) } : null,
    plot: conv.plot ? { title: conv.plot.title, data: normalizePlot(conv.plot.data), role: link?.role ?? undefined } : null,
    sceneState: conv.sceneState,
    memories,
  });
  const msgs = trimHistory(history).map((m) => ({ role: m.role as "user" | "assistant", content: m.content }));

  const enc = new TextEncoder();
  const stream = new ReadableStream({
    async start(ctrl) {
      const send = (t: string) => { try { ctrl.enqueue(enc.encode(t)); } catch { /* 클라이언트가 연결을 끊음 */ } };
      let full = "";
      try {
        for await (const t of streamChat(system, msgs, { signal: req.signal })) { full += t; send(t); }
      } catch (e) {
        if (!req.signal.aborted) send(`\n[[ERROR:${e instanceof LlmError ? e.message : "응답 생성에 실패했습니다. 잠시 후 다시 시도해 주세요."}]]`);
      } finally {
        if (full.trim()) {
          await prisma.message.create({ data: { conversationId, role: "assistant", content: full } });
          await prisma.conversation.update({ where: { id: conversationId }, data: { updatedAt: new Date() } });
        }
        try { ctrl.close(); } catch { /* noop */ }
      }
    },
  });
  return new Response(stream, { headers: { "content-type": "text/plain; charset=utf-8", "cache-control": "no-store" } });
}
