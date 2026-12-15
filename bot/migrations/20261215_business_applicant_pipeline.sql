-- Add a separate business pipeline stage without changing the existing bot-facing status.
ALTER TABLE "OfferApplication"
  ADD COLUMN IF NOT EXISTS "pipelineStage" text NOT NULL DEFAULT 'NEW';

UPDATE "OfferApplication"
SET "pipelineStage" = CASE
  WHEN status = 'ACCEPTED' THEN 'ACCEPTED'
  WHEN status = 'REJECTED' THEN 'REJECTED'
  ELSE 'NEW'
END
WHERE "pipelineStage" = 'NEW';

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conname = 'OfferApplication_pipelineStage_check'
      AND conrelid = '"OfferApplication"'::regclass
  ) THEN
    ALTER TABLE "OfferApplication"
      ADD CONSTRAINT "OfferApplication_pipelineStage_check"
      CHECK ("pipelineStage" IN ('NEW','REVIEWING','SHORTLISTED','ACCEPTED','REJECTED'));
  END IF;
END $$;

CREATE INDEX IF NOT EXISTS "OfferApplication_offerId_pipelineStage_idx"
  ON "OfferApplication" ("offerId", "pipelineStage", "appliedAt" DESC);
