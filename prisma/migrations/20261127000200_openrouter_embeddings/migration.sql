BEGIN;

LOCK TABLE "storymate_v2"."MemoryEntry" IN ACCESS EXCLUSIVE MODE;

DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM "storymate_v2"."MemoryEntry" WHERE embedding IS NOT NULL) THEN
    RAISE EXCEPTION 'Existing embeddings require re-embedding before this migration';
  END IF;
END;
$$;

ALTER TABLE "storymate_v2"."MemoryEntry"
  ALTER COLUMN embedding TYPE extensions.vector(1536);

COMMIT;
