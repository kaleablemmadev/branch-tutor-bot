-- Parent-owned child profiles; existing requests are backfilled without losing history.
CREATE TABLE IF NOT EXISTS "ParentChild" (
  id text PRIMARY KEY DEFAULT (gen_random_uuid())::text,
  "parentId" text NOT NULL REFERENCES "Parent"(id) ON DELETE CASCADE,
  name text NOT NULL,
  "createdAt" timestamp without time zone NOT NULL DEFAULT now(),
  "updatedAt" timestamp without time zone NOT NULL DEFAULT now()
);

ALTER TABLE "ParentRequest"
  ADD COLUMN IF NOT EXISTS "childId" text;

-- Give every existing request a child profile. Requests with the same parent and
-- non-empty childName share a profile; unnamed requests remain separate.
CREATE TEMP TABLE parent_child_backfill ON COMMIT DROP AS
SELECT r.id AS "requestId", r."parentId",
       first_value(gen_random_uuid()) OVER (
         PARTITION BY r."parentId",
           CASE WHEN NULLIF(btrim(r."childName"), '') IS NULL
                THEN 'request:' || r.id
                ELSE 'name:' || lower(btrim(r."childName")) END
         ORDER BY r.id
       )::text AS "childId",
       COALESCE(NULLIF(btrim(r."childName"), ''), 'Child') AS name
FROM "ParentRequest" r
WHERE r."parentId" IS NOT NULL AND r."childId" IS NULL;

INSERT INTO "ParentChild" (id, "parentId", name)
SELECT DISTINCT ON ("childId") "childId", "parentId", name
FROM parent_child_backfill
ORDER BY "childId";

UPDATE "ParentRequest" r
SET "childId" = b."childId"
FROM parent_child_backfill b
WHERE r.id = b."requestId";

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conname = 'ParentRequest_childId_fkey'
      AND conrelid = '"ParentRequest"'::regclass
  ) THEN
    ALTER TABLE "ParentRequest"
      ADD CONSTRAINT "ParentRequest_childId_fkey"
      FOREIGN KEY ("childId") REFERENCES "ParentChild"(id) ON DELETE SET NULL;
  END IF;
END $$;

CREATE INDEX IF NOT EXISTS "ParentChild_parent_created_idx"
  ON "ParentChild" ("parentId", "createdAt");
CREATE INDEX IF NOT EXISTS "ParentRequest_child_created_idx"
  ON "ParentRequest" ("childId", "createdAt" DESC);
