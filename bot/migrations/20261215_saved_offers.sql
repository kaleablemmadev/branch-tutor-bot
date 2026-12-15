-- Tutor saved offers. Applied to the shared PostgreSQL database used by the web app and Telegram bot.
CREATE TABLE IF NOT EXISTS "SavedOffer" (
  "subscriberId" text NOT NULL REFERENCES "TelegramSubscriber"(id) ON DELETE CASCADE,
  "offerId" text NOT NULL REFERENCES "TutoringOffer"(id) ON DELETE CASCADE,
  "createdAt" timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY ("subscriberId", "offerId")
);
CREATE INDEX IF NOT EXISTS "SavedOffer_offerId_idx" ON "SavedOffer" ("offerId");
