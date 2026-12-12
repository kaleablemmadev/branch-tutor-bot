BEGIN;

-- One-time sign-in links for the Branch Tutor web app.
-- The app stores only a SHA-256 hash of each token; the raw token lives only in the sign-in link.
-- Apply once, manually, after taking a database backup. The bot does not run migrations.
CREATE TABLE IF NOT EXISTS "AppLoginToken" (
  id           uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  "tokenHash"  text NOT NULL UNIQUE,
  "telegramId" bigint,
  "createdAt"  timestamptz NOT NULL DEFAULT now(),
  "expiresAt"  timestamptz NOT NULL,
  "confirmedAt" timestamptz,
  "usedAt"     timestamptz
);

CREATE INDEX IF NOT EXISTS "AppLoginToken_expiresAt_idx" ON "AppLoginToken" ("expiresAt");

COMMIT;
