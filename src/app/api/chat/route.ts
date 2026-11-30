import { Prisma } from "@prisma/client";
import { createStoryReplyFilter, stripInternalDays } from "@/lib/memoryTime";
import { applyStoryTime, classifyStoryTime } from "@/lib/storyTime";
import { z } from "zod";
import { prisma } from "@/lib/db";
import { AuthError, getUser } from "@/lib/auth";
import { LlmError, streamChat, type TokenUsage } from "@/lib/llm";
import { buildSystemPrompt, trimHistory } from "@/lib/prompt";
import { retrieveMemories } from "@/lib/memoryRetrieval";
import { normalizePlot, normalizeProfile, normalizeWorld } from "@/lib/schemas";

export const maxDuration = 60;
const Body = z.object({
  conversationId: z.string(),
  content: z.string().trim().min(1).max(4000),
  scenarioUserName: z.string().trim().min(1).max(60).optional(),
});

export async function POST(req: Request) {
  let user: Awaited<ReturnType<typeof getUser>>;
  try {
    user = await getUser();
  } catch (error) {
    if (error instanceof AuthError) return new Response(error.message, { status: 401 });
    throw error;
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

  const prior = await prisma.message.findMany({ where: { conversationId }, orderBy: { createdAt: "desc" }, take: 6,
    select: { role: true, content: true, storyDay: true, storyTime: true } });
  const recentTime = prior.reverse().map((message) => ({ ...message, content: message.content.slice(-600) }));
  const userTiming = await classifyStoryTime(content, conv.storyDay, recentTime, req.signal);
  const userMessage = await prisma.$transaction(async (tx) => {
    const timing = await applyStoryTime(tx, conversationId, conv.storyDay, userTiming);
    const message = await tx.message.create({ data: { conversationId, role: "user", content, ...timing } });
    if (conv.title === "새 대화") {
      await tx.conversation.updateMany({ where: { id: conversationId, title: "새 대화" },
        data: { title: content.replace(/\s+/g, " ").slice(0, 24) } });
    }
    return message;
  }, { maxWait: 5000, timeout: 15000 });
  const storyDay = userMessage.storyDay ?? conv.storyDay;
  const history = await prisma.message.findMany({ where: { conversationId }, orderBy: { createdAt: "asc" } });
  let retrieval: Awaited<ReturnType<typeof retrieveMemories>> | undefined;
  try {
    retrieval = await retrieveMemories(conversationId, content, history.slice(0, -1), storyDay);
  } catch (error) {
    console.warn("장기 기억 검색 실패", error instanceof Error ? error.name : "unknown");
  }

  const system = buildSystemPrompt({
    userName: (process.env.NODE_ENV === "development" ? parsed.data.scenarioUserName : undefined)
      ?? user.name ?? "사용자",
    character: { name: conv.character.name, tagline: conv.character.tagline, profile: normalizeProfile(conv.character.profile) },
    world: conv.world ? { name: conv.world.name, data: normalizeWorld(conv.world.data) } : null,
    plot: conv.plot ? { title: conv.plot.title, data: normalizePlot(conv.plot.data), role: link?.role ?? undefined } : null,
    sceneState: conv.sceneState,
    memories: retrieval?.memories,
    storyDay,
  });
  const msgs = trimHistory(history).map((m) => ({ role: m.role as "user" | "assistant", content: stripInternalDays(m.content, "그날") }));

  const responseId = crypto.randomUUID();
  const enc = new TextEncoder();
  const stream = new ReadableStream({
    async start(ctrl) {
      const send = (t: string) => { try { ctrl.enqueue(enc.encode(t)); } catch { /* 클라이언트가 연결을 끊음 */ } };
      let full = "";
      let raw = "";
      const filterReply = createStoryReplyFilter();
      const emit = (text: string) => { if (text) { full += text; send(text); } };
      let generationUsage: TokenUsage | undefined; // 현재 캐릭터 응답의 실제 생성 토큰임.
      let generationSeconds: number | undefined; // 정상 완료된 모델 요청의 경과 시간(초)임.
      const generationStarted = performance.now(); // 모델에 응답 생성을 요청하기 직전의 시각임.
      try {
        for await (const t of streamChat(system, msgs, {
          signal: req.signal, onUsage: (usage) => { generationUsage = usage; },
        })) { raw += t; emit(filterReply(t)); }
        if (!req.signal.aborted) generationSeconds = (performance.now() - generationStarted) / 1000;
      } catch (e) {
        emit(filterReply("", true));
        if (!req.signal.aborted) send(`\n[[ERROR:${e instanceof LlmError ? e.message : "응답 생성에 실패했습니다. 잠시 후 다시 시도해 주세요."}]]`);
      } finally {
        emit(filterReply("", true));
        try {
          if (full.trim()) {
            let decision = generationSeconds === undefined ? null : await classifyStoryTime(raw, storyDay,
              [...recentTime, { role: "user", content: content.slice(-600), storyDay, storyTime: userMessage.storyTime }], req.signal);
            const applied = userMessage.storyTime;
            if (decision?.days && applied && typeof applied === "object" && !Array.isArray(applied) &&
                applied.appliedDays === decision.days && applied.evidence === decision.evidence) {
              decision = { ...decision, days: 0, reason: "repeated" };
            }
            await prisma.$transaction(async (tx) => {
              const timing = await applyStoryTime(tx, conversationId, storyDay, decision);
              await tx.message.create({ data: { id: responseId, conversationId, role: "assistant", content: full,
                generationUsage, generationSeconds,
                memoryRetrieval: retrieval ? { ...retrieval.metrics, ids: retrieval.memories.map((m) => m.id) } : { status: "error" },
                ...timing } });
              await tx.conversation.update({ where: { id: conversationId }, data: { updatedAt: new Date() } });
            }, { maxWait: 5000, timeout: 15000 });
          }
        } catch (error) {
          const code = error instanceof Prisma.PrismaClientKnownRequestError ? error.code :
            error instanceof Error ? error.name : typeof error;
          console.error("캐릭터 답변 DB 저장 실패", code);
          send("\n[[ERROR:캐릭터 답변을 DB에 저장하지 못했습니다.]]");
        } finally { try { ctrl.close(); } catch { /* noop */ } }
      }
    },
  });
  return new Response(stream, { headers: { "content-type": "text/plain; charset=utf-8", "cache-control": "no-store", "x-storymate-response-id": responseId } });
}
