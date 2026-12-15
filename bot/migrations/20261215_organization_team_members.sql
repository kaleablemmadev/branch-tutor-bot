-- Business team members sign in with their own Telegram-linked app account.
CREATE TABLE IF NOT EXISTS "OrganizationMember" (
  id text PRIMARY KEY,
  "organizationId" text NOT NULL REFERENCES "Organization"(id) ON DELETE CASCADE,
  "telegramUserId" bigint NOT NULL,
  permissions text[] NOT NULL DEFAULT ARRAY['offers:view','applicants:view']::text[],
  "invitedByTelegramId" bigint NOT NULL,
  "createdAt" timestamptz NOT NULL DEFAULT now(),
  "revokedAt" timestamptz,
  CONSTRAINT "OrganizationMember_organizationId_telegramUserId_key"
    UNIQUE ("organizationId", "telegramUserId"),
  CONSTRAINT "OrganizationMember_permissions_check" CHECK (
    permissions <@ ARRAY['offers:view','offers:create','offers:edit','applicants:view','applicants:manage','invites:manage']::text[]
  )
);
CREATE INDEX IF NOT EXISTS "OrganizationMember_telegramUserId_active_idx"
  ON "OrganizationMember" ("telegramUserId") WHERE "revokedAt" IS NULL;
CREATE INDEX IF NOT EXISTS "OrganizationMember_organizationId_active_idx"
  ON "OrganizationMember" ("organizationId") WHERE "revokedAt" IS NULL;
