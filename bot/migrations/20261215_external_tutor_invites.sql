-- Public, one-application-per-link tutor invitations for business offers.
CREATE TABLE IF NOT EXISTS "ExternalTutorInvite" (
  id text PRIMARY KEY,
  "offerId" text NOT NULL REFERENCES "TutoringOffer"(id) ON DELETE CASCADE,
  "tokenHash" text NOT NULL UNIQUE,
  "createdByTelegramId" bigint NOT NULL,
  "createdAt" timestamptz NOT NULL DEFAULT now(),
  "expiresAt" timestamptz NOT NULL,
  "revokedAt" timestamptz,
  "usedAt" timestamptz
);
CREATE INDEX IF NOT EXISTS "ExternalTutorInvite_offerId_createdAt_idx"
  ON "ExternalTutorInvite" ("offerId", "createdAt" DESC);

CREATE TABLE IF NOT EXISTS "ExternalTutorApplication" (
  id text PRIMARY KEY,
  "inviteId" text NOT NULL UNIQUE REFERENCES "ExternalTutorInvite"(id) ON DELETE CASCADE,
  "offerId" text NOT NULL REFERENCES "TutoringOffer"(id) ON DELETE CASCADE,
  "fullName" text NOT NULL,
  "phoneNumber" text NOT NULL,
  "subCity" text NOT NULL,
  grades text[] NOT NULL DEFAULT ARRAY[]::text[],
  subjects text[] NOT NULL DEFAULT ARRAY[]::text[],
  gender text,
  experience text,
  message text,
  "consentAt" timestamptz NOT NULL,
  "pipelineStage" text NOT NULL DEFAULT 'NEW'
    CHECK ("pipelineStage" IN ('NEW','REVIEWING','SHORTLISTED','ACCEPTED','REJECTED')),
  "createdAt" timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS "ExternalTutorApplication_offerId_pipelineStage_idx"
  ON "ExternalTutorApplication" ("offerId", "pipelineStage", "createdAt" DESC);

-- Prevent the same normalized phone number applying more than once to one offer.
CREATE UNIQUE INDEX IF NOT EXISTS "ExternalTutorApplication_offerId_phone_normalized_key"
  ON "ExternalTutorApplication" ("offerId", regexp_replace("phoneNumber", '[^0-9]', '', 'g'));
