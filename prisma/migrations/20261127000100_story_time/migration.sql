BEGIN;

ALTER TABLE "storymate_v2"."Conversation" ADD COLUMN "story_day" INTEGER NOT NULL DEFAULT 0;

ALTER TABLE "storymate_v2"."Message"
  ADD COLUMN "story_day" INTEGER,
  ADD COLUMN "story_time" JSONB;

ALTER TABLE "storymate_v2"."MemoryEntry"
  ADD COLUMN "created_story_day" INTEGER,
  ADD COLUMN "event_story_day" INTEGER,
  ADD COLUMN "original_time_expression" TEXT,
  ADD COLUMN "event_status" TEXT;

COMMIT;
