-- Owner's sample offer, used by the admin to build the business template at approval.
-- Additive. Applied to production.
ALTER TABLE "BusinessSignup" ADD COLUMN IF NOT EXISTS "sampleOffer" text;
