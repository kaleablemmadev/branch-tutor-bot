-- Additive changes for the app features: owner notes and reminders, verified businesses,
-- reports, placement outcomes, referrals, quiet hours. Applied to production.
ALTER TABLE "OfferApplication" ADD COLUMN IF NOT EXISTS "ownerNote" text, ADD COLUMN IF NOT EXISTS "ownerReminderAt" timestamptz;
ALTER TABLE "Organization" ADD COLUMN IF NOT EXISTS "verifiedAt" timestamptz;
ALTER TABLE "TelegramSubscriber" ADD COLUMN IF NOT EXISTS "reminderSentAt" timestamptz, ADD COLUMN IF NOT EXISTS "quietFromHour" smallint, ADD COLUMN IF NOT EXISTS "quietToHour" smallint;
CREATE TABLE IF NOT EXISTS "Report" (id text PRIMARY KEY DEFAULT gen_random_uuid()::text, "reporterTelegramId" bigint NOT NULL, "offerId" text REFERENCES "TutoringOffer" (id) ON DELETE CASCADE, "organizationId" text REFERENCES "Organization" (id) ON DELETE CASCADE, reason text NOT NULL, status text NOT NULL DEFAULT 'OPEN' CHECK (status IN ('OPEN', 'REVIEWED', 'DISMISSED')), "createdAt" timestamptz NOT NULL DEFAULT now());
CREATE TABLE IF NOT EXISTS "PlacementOutcome" ("subscriberId" text NOT NULL REFERENCES "TelegramSubscriber" (id) ON DELETE CASCADE, "offerId" text NOT NULL REFERENCES "TutoringOffer" (id) ON DELETE CASCADE, "tutorConfirmedAt" timestamptz, "ownerConfirmedAt" timestamptz, "createdAt" timestamptz NOT NULL DEFAULT now(), PRIMARY KEY ("subscriberId", "offerId"));
CREATE TABLE IF NOT EXISTS "Referral" (code text PRIMARY KEY, "referrerTelegramId" bigint NOT NULL, "usedByTelegramId" bigint, "createdAt" timestamptz NOT NULL DEFAULT now());
