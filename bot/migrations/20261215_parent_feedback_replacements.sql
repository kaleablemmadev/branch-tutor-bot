-- Parent feedback and explicit tutor replacement tracking.
ALTER TABLE "ParentRequest"
  ADD COLUMN IF NOT EXISTS "replacementOfRequestId" text
  REFERENCES "ParentRequest"(id) ON DELETE SET NULL;

CREATE INDEX IF NOT EXISTS "ParentRequest_replacement_idx"
  ON "ParentRequest" ("replacementOfRequestId")
  WHERE "replacementOfRequestId" IS NOT NULL;

CREATE TABLE IF NOT EXISTS "ParentFeedback" (
  id text PRIMARY KEY DEFAULT gen_random_uuid()::text,
  "parentId" text NOT NULL REFERENCES "Parent"(id) ON DELETE CASCADE,
  "requestId" text NOT NULL REFERENCES "ParentRequest"(id) ON DELETE CASCADE,
  "assignmentId" text NOT NULL REFERENCES "Assignment"(id) ON DELETE CASCADE,
  rating smallint NOT NULL CHECK (rating BETWEEN 1 AND 5),
  category text NOT NULL CHECK (category IN ('TUTOR_QUALITY','AGENCY_COMMUNICATION','SCHEDULING','OTHER')),
  comment text,
  "createdAt" timestamptz NOT NULL DEFAULT now(),
  UNIQUE ("parentId", "assignmentId")
);

CREATE INDEX IF NOT EXISTS "ParentFeedback_request_created_idx"
  ON "ParentFeedback" ("requestId", "createdAt" DESC);
CREATE INDEX IF NOT EXISTS "ParentFeedback_assignment_idx"
  ON "ParentFeedback" ("assignmentId");
