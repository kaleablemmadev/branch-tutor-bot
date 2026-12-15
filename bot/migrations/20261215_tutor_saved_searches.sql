-- Saved tutor searches for the Branch Tutor web app.
CREATE TABLE IF NOT EXISTS "TutorSavedSearch" (
  id text PRIMARY KEY,
  "subscriberId" text NOT NULL REFERENCES "TelegramSubscriber"(id) ON DELETE CASCADE,
  name varchar(80) NOT NULL,
  query text NOT NULL DEFAULT '',
  grades text[] NOT NULL DEFAULT ARRAY[]::text[],
  areas text[] NOT NULL DEFAULT ARRAY[]::text[],
  gender text,
  "createdAt" timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT "TutorSavedSearch_subscriberId_name_key" UNIQUE ("subscriberId", name),
  CONSTRAINT "TutorSavedSearch_gender_check" CHECK (gender IS NULL OR gender IN ('MALE', 'FEMALE'))
);
CREATE INDEX IF NOT EXISTS "TutorSavedSearch_subscriberId_createdAt_idx"
  ON "TutorSavedSearch" ("subscriberId", "createdAt" DESC);
