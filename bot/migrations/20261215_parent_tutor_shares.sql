-- Parent-facing, one-tutor-per-link introductions.
CREATE TABLE IF NOT EXISTS "ParentTutorShare" (
  id text PRIMARY KEY DEFAULT gen_random_uuid()::text,
  "requestId" text NOT NULL REFERENCES "ParentRequest"(id) ON DELETE CASCADE,
  "assignmentId" text NOT NULL REFERENCES "Assignment"(id) ON DELETE CASCADE,
  "subscriberId" text NOT NULL REFERENCES "TelegramSubscriber"(id) ON DELETE CASCADE,
  "tokenHash" text NOT NULL UNIQUE,
  "createdByTelegramId" bigint NOT NULL,
  "createdAt" timestamptz NOT NULL DEFAULT now(),
  "expiresAt" timestamptz NOT NULL,
  "revokedAt" timestamptz,
  "responseStatus" text NOT NULL DEFAULT 'PENDING'
    CHECK ("responseStatus" IN ('PENDING','INTERESTED','NOT_INTERESTED','MORE_INFO')),
  "responseNote" text,
  "respondedAt" timestamptz
);

CREATE INDEX IF NOT EXISTS "ParentTutorShare_request_created_idx"
  ON "ParentTutorShare" ("requestId", "createdAt" DESC);
CREATE INDEX IF NOT EXISTS "ParentTutorShare_assignment_idx"
  ON "ParentTutorShare" ("assignmentId");
CREATE INDEX IF NOT EXISTS "ParentTutorShare_active_token_idx"
  ON "ParentTutorShare" ("tokenHash", "expiresAt")
  WHERE "revokedAt" IS NULL;
CREATE UNIQUE INDEX IF NOT EXISTS "ParentTutorShare_active_tutor_unique"
  ON "ParentTutorShare" ("assignmentId", "subscriberId")
  WHERE "revokedAt" IS NULL;
