-- Tutor documents, applications, phone reveal, notification queue and push devices.
-- Additive only: new tables and one nullable column. Idempotent.
-- Apply once, before deploying the code that uses these tables.

BEGIN;

-- Tutor's phone number, shared only after both sides accept an application.
ALTER TABLE "TelegramSubscriber" ADD COLUMN IF NOT EXISTS "phoneNumber" text;

-- Private documents and profile photo. Files live in private storage; only the path is stored here.
CREATE TABLE IF NOT EXISTS "TutorDocument" (
    id            text        PRIMARY KEY DEFAULT (gen_random_uuid())::text,
    "subscriberId" text       NOT NULL REFERENCES "TelegramSubscriber" (id) ON DELETE CASCADE,
    kind          text        NOT NULL CHECK (kind IN ('TRANSCRIPT_9_12', 'MATRIC_8', 'MATRIC_12', 'PHOTO')),
    "blobPath"    text        NOT NULL,
    "mimeType"    text,
    "sizeBytes"   integer,
    "createdAt"   timestamptz NOT NULL DEFAULT now(),
    "deletedAt"   timestamptz
);
CREATE UNIQUE INDEX IF NOT EXISTS "TutorDocument_one_active_per_kind"
    ON "TutorDocument" ("subscriberId", kind) WHERE "deletedAt" IS NULL;

-- A tutor applying to an offer. Accept and reject are decided by the business owner.
CREATE TABLE IF NOT EXISTS "Application" (
    id                  text        PRIMARY KEY DEFAULT (gen_random_uuid())::text,
    "subscriberId"      text        NOT NULL REFERENCES "TelegramSubscriber" (id) ON DELETE CASCADE,
    "offerId"           text        NOT NULL REFERENCES "TutoringOffer" (id) ON DELETE CASCADE,
    status              text        NOT NULL DEFAULT 'PENDING' CHECK (status IN ('PENDING', 'ACCEPTED', 'REJECTED')),
    "appliedAt"         timestamptz NOT NULL DEFAULT now(),
    "decidedAt"         timestamptz,
    "phoneRevealedAt"   timestamptz,
    UNIQUE ("subscriberId", "offerId")
);
CREATE INDEX IF NOT EXISTS "Application_offer_idx" ON "Application" ("offerId", "appliedAt" DESC);

-- Notifications for the mobile app. One is shown at a time; the rest wait here in order.
CREATE TABLE IF NOT EXISTS "AppNotification" (
    id            text        PRIMARY KEY DEFAULT (gen_random_uuid())::text,
    "subscriberId" text       NOT NULL REFERENCES "TelegramSubscriber" (id) ON DELETE CASCADE,
    type          text        NOT NULL,
    payload       jsonb       NOT NULL DEFAULT '{}'::jsonb,
    status        text        NOT NULL DEFAULT 'QUEUED' CHECK (status IN ('QUEUED', 'SENT', 'ANSWERED')),
    "createdAt"   timestamptz NOT NULL DEFAULT now(),
    "sentAt"      timestamptz,
    "answeredAt"  timestamptz
);
CREATE INDEX IF NOT EXISTS "AppNotification_queue_idx" ON "AppNotification" ("subscriberId", status, "createdAt");

-- Firebase push tokens for the Android app.
CREATE TABLE IF NOT EXISTS "PushDevice" (
    id            text        PRIMARY KEY DEFAULT (gen_random_uuid())::text,
    "subscriberId" text       NOT NULL REFERENCES "TelegramSubscriber" (id) ON DELETE CASCADE,
    token         text        NOT NULL UNIQUE,
    platform      text        NOT NULL DEFAULT 'android',
    "createdAt"   timestamptz NOT NULL DEFAULT now(),
    "lastSeenAt"  timestamptz NOT NULL DEFAULT now()
);

COMMIT;
