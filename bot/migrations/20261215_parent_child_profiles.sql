-- Optional parent-only label to group requests by child in the app.
ALTER TABLE "ParentRequest"
  ADD COLUMN IF NOT EXISTS "childName" text;

CREATE INDEX IF NOT EXISTS "ParentRequest_parent_child_created_idx"
  ON "ParentRequest" ("parentId", "childName", "createdAt" DESC);
