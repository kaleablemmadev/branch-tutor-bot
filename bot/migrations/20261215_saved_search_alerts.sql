-- Per-saved-search notification controls and deduplicated tutor delivery receipts.
ALTER TABLE "TutorSavedSearch"
  ADD COLUMN IF NOT EXISTS "notificationsEnabled" boolean NOT NULL DEFAULT true;
CREATE TABLE IF NOT EXISTS "TutorSavedSearchDelivery" (
  "subscriberId" text NOT NULL REFERENCES "TelegramSubscriber"(id) ON DELETE CASCADE,
  "offerId" text NOT NULL REFERENCES "TutoringOffer"(id) ON DELETE CASCADE,
  "searchId" text REFERENCES "TutorSavedSearch"(id) ON DELETE SET NULL,
  "sentAt" timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY ("subscriberId", "offerId")
);
CREATE INDEX IF NOT EXISTS "TutorSavedSearchDelivery_sentAt_idx" ON "TutorSavedSearchDelivery" ("sentAt" DESC);
