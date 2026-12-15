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

-- Existing requests with the same parent and child name share one profile.
INSERT INTO "ParentChild" (id, "parentId", name)
SELECT gen_random_uuid()::text, r."parentId", min(btrim(r."childName"))
FROM "ParentRequest" r
WHERE r."parentId" IS NOT NULL
  AND NULLIF(btrim(r."childName"), '') IS NOT NULL
  AND r."childId" IS NULL
GROUP BY r."parentId", lower(btrim(r."childName"))
ON CONFLICT (id) DO NOTHING;

UPDATE "ParentRequest" r
SET "childId" = c.id
FROM "ParentChild" c
WHERE r."parentId" = c."parentId"
  AND lower(btrim(r."childName")) = lower(btrim(c.name))
  AND NULLIF(btrim(r."childName"), '') IS NOT NULL
  AND r."childId" IS NULL;

-- Requests without a name each receive a separate profile, preserving separation.
INSERT INTO "ParentChild" (id, "parentId", name)
SELECT 'legacy-' || r.id, r."parentId", 'Child'
FROM "ParentRequest" r
WHERE r."parentId" IS NOT NULL
  AND NULLIF(btrim(r."childName"), '') IS NULL
  AND r."childId" IS NULL
ON CONFLICT (id) DO NOTHING;

UPDATE "ParentRequest" r
SET "childId" = 'legacy-' || r.id
WHERE r."parentId" IS NOT NULL
  AND NULLIF(btrim(r."childName"), '') IS NULL
  AND r."childId" IS NULL;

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
