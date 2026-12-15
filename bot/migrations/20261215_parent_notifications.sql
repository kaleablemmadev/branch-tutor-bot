-- Parent in-app notifications and per-category delivery preferences.
CREATE TABLE IF NOT EXISTS "ParentNotification" (
  id text PRIMARY KEY DEFAULT gen_random_uuid()::text,
  "parentId" text NOT NULL REFERENCES "Parent"(id) ON DELETE CASCADE,
  category text NOT NULL CHECK (category IN ('REQUEST_UPDATES','TUTOR_INTRODUCTIONS','PLACEMENT_UPDATES')),
  title text NOT NULL,
  message text NOT NULL,
  href text NOT NULL,
  "sourceKey" text UNIQUE,
  "createdAt" timestamptz NOT NULL DEFAULT now(),
  "readAt" timestamptz
);
CREATE INDEX IF NOT EXISTS "ParentNotification_parent_created_idx"
  ON "ParentNotification" ("parentId", "createdAt" DESC);
CREATE INDEX IF NOT EXISTS "ParentNotification_unread_idx"
  ON "ParentNotification" ("parentId", "createdAt" DESC)
  WHERE "readAt" IS NULL;

CREATE TABLE IF NOT EXISTS "ParentNotificationPreference" (
  id text PRIMARY KEY DEFAULT gen_random_uuid()::text,
  "parentId" text NOT NULL REFERENCES "Parent"(id) ON DELETE CASCADE,
  category text NOT NULL CHECK (category IN ('REQUEST_UPDATES','TUTOR_INTRODUCTIONS','PLACEMENT_UPDATES')),
  enabled boolean NOT NULL DEFAULT true,
  "updatedAt" timestamptz NOT NULL DEFAULT now(),
  UNIQUE ("parentId", category)
);