-- Hashed client-address rate limits for Telegram web sign-in initiation.
CREATE TABLE IF NOT EXISTS "AppLoginRateLimit" (
  "ipHash" text PRIMARY KEY,
  attempts integer NOT NULL DEFAULT 0 CHECK (attempts >= 0),
  "windowStartedAt" timestamptz NOT NULL DEFAULT now(),
  "updatedAt" timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS "AppLoginRateLimit_updatedAt_idx"
  ON "AppLoginRateLimit" ("updatedAt");
