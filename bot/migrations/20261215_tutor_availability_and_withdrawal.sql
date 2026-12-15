-- Tutor weekly availability, recently viewed offers, and safe application withdrawal.
CREATE TABLE IF NOT EXISTS "TutorAvailability" (
  id text PRIMARY KEY DEFAULT gen_random_uuid()::text,
  "subscriberId" text NOT NULL REFERENCES "TelegramSubscriber"(id) ON DELETE CASCADE,
  "dayOfWeek" smallint NOT NULL CHECK ("dayOfWeek" BETWEEN 0 AND 6),
  "startTime" time NOT NULL,
  "endTime" time NOT NULL,
  "updatedAt" timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT "TutorAvailability_valid_range_check" CHECK ("startTime" < "endTime"),
  CONSTRAINT "TutorAvailability_subscriberId_dayOfWeek_key" UNIQUE ("subscriberId", "dayOfWeek")
);
CREATE INDEX IF NOT EXISTS "TutorAvailability_subscriberId_idx" ON "TutorAvailability" ("subscriberId");
CREATE TABLE IF NOT EXISTS "TutorRecentOfferView" (
  "subscriberId" text NOT NULL REFERENCES "TelegramSubscriber"(id) ON DELETE CASCADE,
  "offerId" text NOT NULL REFERENCES "TutoringOffer"(id) ON DELETE CASCADE,
  "viewedAt" timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY ("subscriberId", "offerId")
);
CREATE INDEX IF NOT EXISTS "TutorRecentOfferView_subscriberId_viewedAt_idx"
  ON "TutorRecentOfferView" ("subscriberId", "viewedAt" DESC);
ALTER TABLE "OfferApplication" DROP CONSTRAINT IF EXISTS "OfferApplication_status_check";
ALTER TABLE "OfferApplication" ADD CONSTRAINT "OfferApplication_status_check"
  CHECK (status IN ('PENDING', 'ACCEPTED', 'REJECTED', 'WITHDRAWN'));
ALTER TABLE "OfferApplication" DROP CONSTRAINT IF EXISTS "OfferApplication_pipelineStage_check";
ALTER TABLE "OfferApplication" ADD CONSTRAINT "OfferApplication_pipelineStage_check"
  CHECK ("pipelineStage" IN ('NEW', 'REVIEWING', 'SHORTLISTED', 'ACCEPTED', 'REJECTED', 'WITHDRAWN'));
