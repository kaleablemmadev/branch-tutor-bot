-- Replaces the production OfferApplication table (it was empty) with the schema the bot uses,
-- plus the decision columns used by the owner's Accept/Reject card. Already applied to production.
BEGIN;

DROP TABLE IF EXISTS "OfferApplication";

CREATE TABLE "OfferApplication" (
    "subscriberId"     text        NOT NULL REFERENCES "TelegramSubscriber" (id) ON DELETE CASCADE,
    "offerId"          text        NOT NULL REFERENCES "TutoringOffer" (id) ON DELETE CASCADE,
    "appliedAt"        timestamptz NOT NULL DEFAULT now(),
    status             text        NOT NULL DEFAULT 'PENDING' CHECK (status IN ('PENDING', 'ACCEPTED', 'REJECTED')),
    "decidedAt"        timestamptz,
    "phoneRevealedAt"  timestamptz,
    "ownerNotifiedAt"  timestamptz,
    PRIMARY KEY ("subscriberId", "offerId")
);
CREATE INDEX IF NOT EXISTS "OfferApplication_offerId_idx" ON "OfferApplication" ("offerId");

COMMIT;
