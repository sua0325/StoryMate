"use strict";

// StoryMate의 기존 의존성을 프로젝트 루트에서 불러옴.
const { createRequire } = require("node:module");
const { join, resolve } = require("node:path");
const { readFileSync } = require("node:fs");

async function main() {
  const [conversationId, root] = process.argv.slice(2); // 평가할 DB 대화의 ID임.
  if (!conversationId) throw new Error("대화 ID가 필요함.");

  const projectRoot = root ? resolve(root) : join(__dirname, "..", "..");
  const schema = readFileSync(join(projectRoot, "prisma", "schema.prisma"), "utf8");
  if (!schema.includes('env("STORYMATE_V2_DATABASE_URL")')) throw new Error("현재 StoryMate 프로젝트가 필요합니다."); // StoryMate의 package.json이 있는 경로임.
  const fromProject = createRequire(join(projectRoot, "package.json")); // 프로젝트 의존성 로더임.
  const { loadEnvConfig } = fromProject("@next/env"); // StoryMate 환경 파일 로더임.
  loadEnvConfig(projectRoot, process.env.NODE_ENV !== "production");
  const { PrismaClient } = fromProject("@prisma/client"); // 기존 스키마로 생성된 Prisma 클라이언트 클래스임.
  const prisma = new PrismaClient(); // 개발 또는 지정된 StoryMate DB 연결임.

  try {
    const snapshot = await prisma.$transaction(async (db) => { // 동일 DB 스냅샷의 읽기 결과이며 db는 트랜잭션 연결임.
      const capturedAt = new Date(); // 원본을 읽기 시작한 시각임.
      const conversation = await db.conversation.findUnique({ // 대화와 서버 프롬프트의 설정 및 기억 자료임.
        where: { id: conversationId },
        select: {
          id: true, title: true, storyDay: true, sceneState: true, createdAt: true, updatedAt: true,
          user: { select: { name: true } },
          character: { select: { id: true, name: true, tagline: true, profile: true, greeting: true, updatedAt: true } },
          world: { select: { name: true, data: true, updatedAt: true } },
          plot: { select: { id: true, title: true, data: true, updatedAt: true } },
          messages: {
            orderBy: [{ createdAt: "asc" }, { id: "asc" }],
            select: { id: true, role: true, content: true, createdAt: true, storyDay: true, storyTime: true, generationUsage: true, generationSeconds: true, memoryExtraction: true, memoryRetrieval: true },
          },
          memories: { orderBy: [{ turn: "asc" }, { createdAt: "asc" }, { id: "asc" }] },
        },
      });
      if (!conversation) throw new Error("지정한 대화가 StoryMate DB에 없음.");

      const plotCharacter = conversation.plot && await db.plotCharacter.findUnique({ // 현재 플롯에서 캐릭터에 지정된 역할임.
        where: { plotId_characterId: { plotId: conversation.plot.id, characterId: conversation.character.id } },
        select: { role: true },
      });
      // 공유 설정, 인덱스, 디스크 여유 공간을 제외한 채팅방 소유 행의 PostgreSQL 저장 크기임.
      const storage = await db.$queryRaw`
        SELECT 'conversation' AS name, COUNT(*) AS rows, COALESCE(SUM(pg_column_size(c)), 0) AS bytes
        FROM "storymate_db"."Conversation" c WHERE c.id = ${conversationId}
        UNION ALL
        SELECT 'messages', COUNT(*), COALESCE(SUM(pg_column_size(m)), 0)
        FROM "storymate_db"."Message" m WHERE m."conversationId" = ${conversationId}
        UNION ALL
        SELECT 'memories', COUNT(*), COALESCE(SUM(pg_column_size(m)), 0)
        FROM "storymate_db"."MemoryEntry" m WHERE m."conversationId" = ${conversationId}
        UNION ALL
        SELECT 'embeddings', COUNT(m.embedding), COALESCE(SUM(pg_column_size(m.embedding)), 0)
        FROM "storymate_db"."MemoryEntry" m WHERE m."conversationId" = ${conversationId}
      `;
      const tables = Object.fromEntries(storage.map(({ name, rows, bytes }) =>
        [name, { rows: Number(rows), row_bytes: Number(bytes) }]));
      const db_usage = {
        scope: "conversation_snapshot", size_method: "postgresql_pg_column_size",
        tables, total_row_bytes: storage.reduce((sum, row) => sum + (row.name === "embeddings" ? 0 : Number(row.bytes)), 0),
      };
      return { capturedAt, memory_format: "simplemem", ...conversation, plotRole: plotCharacter?.role ?? null, db_usage };
    }, { isolationLevel: "RepeatableRead" });
    process.stdout.write(JSON.stringify(snapshot));
  } finally {
    await prisma.$disconnect();
  }
}

main().catch((error) => { // DB 조회 실패 여부를 호출자에게 반환함.
  process.stderr.write(String(error.message) + "\n");
  process.exitCode = 1;
});
