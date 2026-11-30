BEGIN;

CREATE SCHEMA IF NOT EXISTS extensions;
CREATE EXTENSION IF NOT EXISTS vector WITH SCHEMA extensions;

-- CreateSchema
CREATE SCHEMA IF NOT EXISTS "storymate_v2";

-- CreateTable
CREATE TABLE "storymate_v2"."User" (
    "id" TEXT NOT NULL,
    "email" TEXT NOT NULL,
    "name" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "User_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "storymate_v2"."Character" (
    "id" TEXT NOT NULL,
    "ownerId" TEXT,
    "name" TEXT NOT NULL,
    "imageUrl" TEXT,
    "tagline" TEXT NOT NULL,
    "genre" TEXT NOT NULL,
    "isPublic" BOOLEAN NOT NULL DEFAULT false,
    "profile" JSONB NOT NULL,
    "greeting" TEXT NOT NULL,
    "worldId" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Character_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "storymate_v2"."WorldSetting" (
    "id" TEXT NOT NULL,
    "ownerId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "data" JSONB NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "WorldSetting_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "storymate_v2"."StoryPlot" (
    "id" TEXT NOT NULL,
    "ownerId" TEXT NOT NULL,
    "kind" TEXT NOT NULL DEFAULT 'storychat',
    "title" TEXT NOT NULL,
    "summary" TEXT,
    "data" JSONB NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "StoryPlot_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "storymate_v2"."PlotCharacter" (
    "plotId" TEXT NOT NULL,
    "characterId" TEXT NOT NULL,
    "role" TEXT,

    CONSTRAINT "PlotCharacter_pkey" PRIMARY KEY ("plotId","characterId")
);

-- CreateTable
CREATE TABLE "storymate_v2"."Conversation" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "characterId" TEXT NOT NULL,
    "plotId" TEXT,
    "worldId" TEXT,
    "title" TEXT NOT NULL DEFAULT '새 대화',
    "sceneState" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Conversation_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "storymate_v2"."Message" (
    "id" TEXT NOT NULL,
    "conversationId" TEXT NOT NULL,
    "role" TEXT NOT NULL,
    "content" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "generationUsage" JSONB,
    "generationSeconds" DOUBLE PRECISION,
    "memoryProcessed" BOOLEAN NOT NULL DEFAULT false,
    "memoryExtraction" JSONB,
    "memoryRetrieval" JSONB,

    CONSTRAINT "Message_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "storymate_v2"."MemoryEntry" (
    "id" TEXT NOT NULL,
    "conversationId" TEXT NOT NULL,
    "messageId" TEXT,
    "turn" INTEGER NOT NULL,
    "text" TEXT NOT NULL,
    "origin" TEXT NOT NULL DEFAULT 'auto',
    "isMajor" BOOLEAN NOT NULL DEFAULT false,
    "protected" BOOLEAN NOT NULL DEFAULT false,
    "sourceTurns" INTEGER[],
    "metadata" JSONB NOT NULL,
    "embedding" extensions.vector(768),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "MemoryEntry_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "User_email_key" ON "storymate_v2"."User"("email");

-- CreateIndex
CREATE INDEX "Character_ownerId_idx" ON "storymate_v2"."Character"("ownerId");

-- CreateIndex
CREATE INDEX "Character_isPublic_genre_idx" ON "storymate_v2"."Character"("isPublic", "genre");

-- CreateIndex
CREATE INDEX "WorldSetting_ownerId_idx" ON "storymate_v2"."WorldSetting"("ownerId");

-- CreateIndex
CREATE INDEX "StoryPlot_ownerId_idx" ON "storymate_v2"."StoryPlot"("ownerId");

-- CreateIndex
CREATE INDEX "Conversation_userId_updatedAt_idx" ON "storymate_v2"."Conversation"("userId", "updatedAt");

-- CreateIndex
CREATE INDEX "Conversation_characterId_idx" ON "storymate_v2"."Conversation"("characterId");

-- CreateIndex
CREATE INDEX "Message_conversationId_createdAt_idx" ON "storymate_v2"."Message"("conversationId", "createdAt");

-- CreateIndex
CREATE UNIQUE INDEX "MemoryEntry_messageId_key" ON "storymate_v2"."MemoryEntry"("messageId");

-- CreateIndex
CREATE INDEX "MemoryEntry_conversationId_turn_idx" ON "storymate_v2"."MemoryEntry"("conversationId", "turn");

-- AddForeignKey
ALTER TABLE "storymate_v2"."Character" ADD CONSTRAINT "Character_ownerId_fkey" FOREIGN KEY ("ownerId") REFERENCES "storymate_v2"."User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "storymate_v2"."Character" ADD CONSTRAINT "Character_worldId_fkey" FOREIGN KEY ("worldId") REFERENCES "storymate_v2"."WorldSetting"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "storymate_v2"."WorldSetting" ADD CONSTRAINT "WorldSetting_ownerId_fkey" FOREIGN KEY ("ownerId") REFERENCES "storymate_v2"."User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "storymate_v2"."StoryPlot" ADD CONSTRAINT "StoryPlot_ownerId_fkey" FOREIGN KEY ("ownerId") REFERENCES "storymate_v2"."User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "storymate_v2"."PlotCharacter" ADD CONSTRAINT "PlotCharacter_plotId_fkey" FOREIGN KEY ("plotId") REFERENCES "storymate_v2"."StoryPlot"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "storymate_v2"."PlotCharacter" ADD CONSTRAINT "PlotCharacter_characterId_fkey" FOREIGN KEY ("characterId") REFERENCES "storymate_v2"."Character"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "storymate_v2"."Conversation" ADD CONSTRAINT "Conversation_userId_fkey" FOREIGN KEY ("userId") REFERENCES "storymate_v2"."User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "storymate_v2"."Conversation" ADD CONSTRAINT "Conversation_characterId_fkey" FOREIGN KEY ("characterId") REFERENCES "storymate_v2"."Character"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "storymate_v2"."Conversation" ADD CONSTRAINT "Conversation_plotId_fkey" FOREIGN KEY ("plotId") REFERENCES "storymate_v2"."StoryPlot"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "storymate_v2"."Conversation" ADD CONSTRAINT "Conversation_worldId_fkey" FOREIGN KEY ("worldId") REFERENCES "storymate_v2"."WorldSetting"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "storymate_v2"."Message" ADD CONSTRAINT "Message_conversationId_fkey" FOREIGN KEY ("conversationId") REFERENCES "storymate_v2"."Conversation"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "storymate_v2"."MemoryEntry" ADD CONSTRAINT "MemoryEntry_conversationId_fkey" FOREIGN KEY ("conversationId") REFERENCES "storymate_v2"."Conversation"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "storymate_v2"."MemoryEntry"
  ADD CONSTRAINT "MemoryEntry_origin_check" CHECK (origin IN ('auto', 'manual')),
  ADD CONSTRAINT "MemoryEntry_text_length_check" CHECK (
    char_length(btrim(text)) BETWEEN 1 AND CASE WHEN origin = 'manual' THEN 150 ELSE 600 END
  );

COMMIT;
