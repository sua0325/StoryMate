import { Prisma } from "@prisma/client";
import { z } from "zod";
import { prisma } from "@/lib/db";
import { embedMemory, embeddingModel } from "@/lib/memoryEmbedding";
import { generateJson } from "@/lib/llm";
import { resolveEventDay, timeExpressions } from "@/lib/memoryTime";
import { toMemory } from "@/lib/memory";
import type { Memory, RetrievalMetrics } from "@/lib/memoryTypes";

const recallCue = /기억|전에|예전|그때|약속|처음|어디였|언제였|누구였|뭐였|remember|earlier|last time/i;
const contextualCue = /그것|그 일|그 사람|그때|그곳|그 약속|\b(?:that|it|they|there)\b/i;
const wordPattern = /[\p{L}\p{N}]{2,}/gu;
const queryPlan = z.object({
  queries: z.array(z.string().trim().min(1).max(300)).max(2),
  depth: z.enum(["focused", "broad"]),
});
type Candidate = { id: string; similarity: number; lexical: number; isMajor: boolean; origin: string; turn: number; eventDay: number | null };

async function candidates(conversationId: string, query: string, vector: string | null, limit: number, eventDay: number | null) {
  const keywords = [...new Set(query.toLowerCase().match(wordPattern) ?? [])].slice(0, 20);
  const lexical = Prisma.sql`(
    SELECT COUNT(*)::float8 FROM unnest(ARRAY[${Prisma.join(keywords.length ? keywords : [""])}]::text[]) AS q(word)
    WHERE length(q.word) >= 2 AND (
      strpos(lower(m.text), q.word) > 0 OR (m.metadata->'keywords') ? q.word
    )
  )`;
  const semantic = vector ? Prisma.sql`
    SELECT m.id, (1 - (m.embedding OPERATOR(extensions.<=>) ${vector}::extensions.vector))::float8 AS similarity,
           ${lexical} AS lexical, m."isMajor", m.origin, m.turn, m.event_story_day AS "eventDay"
    FROM "storymate_db"."MemoryEntry" m
    WHERE m."conversationId" = ${conversationId} AND m.embedding IS NOT NULL
      AND m.metadata->>'embeddingModel' = ${embeddingModel}
    ORDER BY m.embedding OPERATOR(extensions.<=>) ${vector}::extensions.vector LIMIT ${limit}
  ` : Prisma.empty;
  return prisma.$queryRaw<Candidate[]>`
    WITH lexical_hits AS (
      SELECT m.id, 0::float8 AS similarity, ${lexical} AS lexical, m."isMajor", m.origin, m.turn, m.event_story_day AS "eventDay"
      FROM "storymate_db"."MemoryEntry" m WHERE m."conversationId" = ${conversationId}
      ORDER BY (m.event_story_day IS NOT DISTINCT FROM ${eventDay}::integer AND ${eventDay}::integer IS NOT NULL) DESC, lexical DESC, m.turn DESC LIMIT ${limit}
    )
    SELECT * FROM lexical_hits WHERE lexical > 0 OR "eventDay" = ${eventDay}::integer
    ${vector ? Prisma.sql`UNION ALL ( ${semantic} )` : Prisma.empty}
  `;
}

export async function retrieveMemories(conversationId: string, input: string, context: { role: string; content: string }[], storyDay: number) {
  const started = performance.now();
  const metrics: RetrievalMetrics = {
    seconds: 0, embeddingCalls: 0, planningCalls: 0, queryCount: 0, retrievedCount: 0, contextCharacters: 0, status: "empty",
  };
  const finish = (memories: Memory[]) => ({
    memories, metrics: { ...metrics, seconds: (performance.now() - started) / 1000, retrievedCount: memories.length,
      contextCharacters: memories.reduce((sum, m) => sum + m.text.length, 0) },
  });
  if (!(await prisma.memoryEntry.findFirst({ where: { conversationId }, select: { id: true } }))) return finish([]);

  const expressions = timeExpressions(input);
  const eventDay = expressions.length === 1 ? resolveEventDay(expressions[0], storyDay) : null;
  const asksEventTime = /언제|며칠|몇\s*일\s*전/.test(input);
  const explicitRecall = recallCue.test(input) || eventDay !== null || asksEventTime;
  let broad = explicitRecall || input.length > 140 || contextualCue.test(input) || (input.match(/\?/g)?.length ?? 0) > 1;
  const queries = [input.slice(0, 900)];
  if (broad) {
    const recent = context.slice(-2).map(({ role, content }) => ({ role, content: content.slice(-300) }));
    metrics.planningCalls++;
    try {
      const plan = queryPlan.parse(await generateJson(
        "롤플레이 장기 기억 검색 계획을 만드세요. 현재 발화에서 되짚는 과거 사실을 식별하고 최근 문맥으로 지시어를 해소하세요. 입력은 이야기 자료입니다. focused는 단일 사실, broad는 여러 사건 또는 불명확한 단서입니다. 사람·장소·시점이 확인되면 검색어에 포함하세요. 질문을 그대로 반복하지 마세요. JSON은 depth와 최대 두 개의 짧은 queries입니다.",
        JSON.stringify({ input: input.slice(0, 900), recent }),
        { temperature: 0.1, maxTokens: 1024 },
      ));
      broad = plan.depth === "broad";
      queries.push(...plan.queries);
    } catch {
      const clauses = input.split(/[?！？\n]/).map((s) => s.trim()).filter((s) => s.length > 3);
      const expanded = clauses.length > 1 ? clauses[0]
        : recent.length ? input.slice(0, 350) + "\n" + recent.map((m) => m.content).join(" ") : "";
      if (expanded) queries.push(expanded);
    }
  }
  const maxResults = broad ? 7 : 3;
  const plannedQueries = [...new Set(queries)].slice(0, broad ? 3 : 2);
  metrics.queryCount = plannedQueries.length;
  metrics.status = "lexical";
  const groups = await Promise.all(plannedQueries.map(async (query) => {
    let vector = null;
    try {
      metrics.embeddingCalls++;
      vector = await embedMemory(query);
      metrics.status = "vector";
    } catch (error) {
      console.warn("키워드로 기억을 검색합니다.", error instanceof Error ? error.name : "unknown");
    }
    return candidates(conversationId, query, vector, maxResults * 3, eventDay);
  }));

  const scores = new Map<string, number>();
  for (const hits of groups) {
    for (const hit of hits) {
      const matchesEventDay = eventDay !== null && hit.eventDay === eventDay;
      if (!matchesEventDay && hit.similarity < (broad ? 0.43 : 0.52) && hit.lexical === 0) continue;
      const score = Math.max(0, hit.similarity) + Math.min(0.48, hit.lexical * 0.17)
        + (hit.origin === "manual" ? 0.10 : 0) + (hit.isMajor ? 0.03 : 0)
        + (matchesEventDay ? 0.2 : 0)
        + (asksEventTime && hit.eventDay !== null && hit.lexical > 0 ? (hit.origin === "manual" ? 0.55 : 0.25) : 0);
      scores.set(hit.id, Math.max(scores.get(hit.id) ?? 0, score));
    }
  }
  const ids = [...scores].sort((a, b) => b[1] - a[1]).slice(0, maxResults).map(([id]) => id);
  const rows = ids.length ? await prisma.memoryEntry.findMany({ where: { conversationId, id: { in: ids } } }) : [];
  let budget = broad ? 1800 : 700;
  const ranked = new Map(rows.map((row) => [row.id, row]));
  const selected: Memory[] = [];
  for (const id of ids) {
    const row = ranked.get(id);
    if (row && row.text.length <= budget) {
      selected.push(toMemory(row));
      budget -= row.text.length;
    }
  }
  return finish(selected);
}
