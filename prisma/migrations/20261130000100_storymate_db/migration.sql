-- On existing installations the schema and Prisma history have already been renamed.
-- On a fresh installation Prisma owns the target schema and historical SQL creates the legacy schema.
DO $$
DECLARE
  table_name text;
BEGIN
  IF to_regnamespace('storymate_v2') IS NULL THEN
    IF to_regclass('storymate_db."User"') IS NULL THEN
      RAISE EXCEPTION 'Expected the renamed StoryMate schema';
    END IF;
    RETURN;
  END IF;

  IF to_regclass('storymate_v2._prisma_migrations') IS NOT NULL THEN
    RAISE EXCEPTION 'Rename the existing StoryMate schema and its migration history before deployment';
  END IF;

  FOREACH table_name IN ARRAY ARRAY['User', 'Character', 'WorldSetting', 'StoryPlot', 'PlotCharacter', 'Conversation', 'Message', 'MemoryEntry']
  LOOP
    EXECUTE format('ALTER TABLE storymate_v2.%I SET SCHEMA storymate_db', table_name);
  END LOOP;
  DROP SCHEMA storymate_v2;
END;
$$;
