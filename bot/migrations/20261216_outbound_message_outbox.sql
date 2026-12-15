-- Durable Telegram delivery queue shared by the web app and bot worker.
-- Additive and safe to run more than once.
CREATE TABLE IF NOT EXISTS "OutboundMessage" (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  recipient bigint NOT NULL,
  text text NOT NULL,
  status text NOT NULL DEFAULT 'PENDING'
    CHECK (status IN ('PENDING', 'SENT', 'FAILED')),
  attempts integer NOT NULL DEFAULT 0,
  "nextAttemptAt" timestamptz NOT NULL DEFAULT now(),
  "lastError" text,
  "createdAt" timestamptz NOT NULL DEFAULT now(),
  "sentAt" timestamptz
);

CREATE INDEX CONCURRENTLY IF NOT EXISTS "OutboundMessage_pending_idx"
  ON "OutboundMessage" ("nextAttemptAt")
  WHERE status = 'PENDING';
