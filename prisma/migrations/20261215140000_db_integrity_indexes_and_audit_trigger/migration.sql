-- Phase C: Database Integrity, Concurrency Constraints, Query Indexes & AuditLog Immutability
-- NOTE: Before deploying to a live database with existing data, run the read-only
-- duplicate-detection queries documented in DATABASE_DESIGN.md Section 3.

-- 1. Partial unique indexes enforcing BR-03 and BR-05 under concurrent transactions
CREATE UNIQUE INDEX IF NOT EXISTS "BorrowRequest_one_active_per_equipment_idx"
  ON "BorrowRequest" ("equipmentId")
  WHERE "status" IN ('APPROVED', 'ISSUED');

CREATE UNIQUE INDEX IF NOT EXISTS "BorrowRequest_one_active_per_student_equipment_idx"
  ON "BorrowRequest" ("equipmentId", "studentId")
  WHERE "status" IN ('PENDING', 'APPROVED', 'ISSUED');

-- 2. Case-insensitive functional unique indexes preventing concurrent case-variant duplicates
CREATE UNIQUE INDEX IF NOT EXISTS "Equipment_assetCode_lower_key"
  ON "Equipment" (LOWER("assetCode"));

CREATE UNIQUE INDEX IF NOT EXISTS "Category_name_lower_key"
  ON "Category" (LOWER("name"));

CREATE UNIQUE INDEX IF NOT EXISTS "Location_name_lower_key"
  ON "Location" (LOWER("name"));

CREATE UNIQUE INDEX IF NOT EXISTS "User_email_lower_key"
  ON "User" (LOWER("email"));

-- 3. Composite and ordering B-tree indexes for hot dashboard, list & activity queries
CREATE INDEX IF NOT EXISTS "Equipment_isArchived_createdAt_idx"
  ON "Equipment" ("isArchived", "createdAt");

CREATE INDEX IF NOT EXISTS "BorrowRequest_createdAt_idx"
  ON "BorrowRequest" ("createdAt");

CREATE INDEX IF NOT EXISTS "BorrowRequest_updatedAt_idx"
  ON "BorrowRequest" ("updatedAt");

CREATE INDEX IF NOT EXISTS "DamageReport_reportedById_status_idx"
  ON "DamageReport" ("reportedById", "status");

CREATE INDEX IF NOT EXISTS "DamageReport_updatedAt_idx"
  ON "DamageReport" ("updatedAt");

CREATE INDEX IF NOT EXISTS "AuditLog_action_createdAt_idx"
  ON "AuditLog" ("action", "createdAt");

-- 4. Trigram search indexes accelerating leading-wildcard ILIKE queries (pg_trgm)
CREATE EXTENSION IF NOT EXISTS pg_trgm;

CREATE INDEX IF NOT EXISTS "Equipment_name_trgm_idx"
  ON "Equipment" USING GIN ("name" gin_trgm_ops);

CREATE INDEX IF NOT EXISTS "Equipment_assetCode_trgm_idx"
  ON "Equipment" USING GIN ("assetCode" gin_trgm_ops);

CREATE INDEX IF NOT EXISTS "Equipment_serialNumber_trgm_idx"
  ON "Equipment" USING GIN ("serialNumber" gin_trgm_ops)
  WHERE "serialNumber" IS NOT NULL;

CREATE INDEX IF NOT EXISTS "AuditLog_action_trgm_idx"
  ON "AuditLog" USING GIN ("action" gin_trgm_ops);

-- 5. Domain invariant CHECK constraints (added NOT VALID first to minimize lock duration)
ALTER TABLE "BorrowRequest"
  ADD CONSTRAINT "BorrowRequest_returned_fields_chk"
  CHECK (
    ("status" <> 'RETURNED')
    OR ("returnedAt" IS NOT NULL AND "returnCondition" IS NOT NULL)
  ) NOT VALID;
ALTER TABLE "BorrowRequest" VALIDATE CONSTRAINT "BorrowRequest_returned_fields_chk";

ALTER TABLE "BorrowRequest"
  ADD CONSTRAINT "BorrowRequest_issued_timestamp_chk"
  CHECK (("status" <> 'ISSUED') OR ("issuedAt" IS NOT NULL)) NOT VALID;
ALTER TABLE "BorrowRequest" VALIDATE CONSTRAINT "BorrowRequest_issued_timestamp_chk";

ALTER TABLE "DamageReport"
  ADD CONSTRAINT "DamageReport_resolved_timestamp_chk"
  CHECK (("status" <> 'RESOLVED') OR ("resolvedAt" IS NOT NULL)) NOT VALID;
ALTER TABLE "DamageReport" VALIDATE CONSTRAINT "DamageReport_resolved_timestamp_chk";

-- 6. Database-level append-only immutability trigger on AuditLog
CREATE OR REPLACE FUNCTION prevent_audit_log_mutation()
RETURNS TRIGGER AS $$
BEGIN
  RAISE EXCEPTION 'AuditLog is append-only; % is prohibited.', TG_OP;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS "AuditLog_prevent_mutation_trg" ON "AuditLog";
CREATE TRIGGER "AuditLog_prevent_mutation_trg"
  BEFORE UPDATE OR DELETE ON "AuditLog"
  FOR EACH ROW
  EXECUTE FUNCTION prevent_audit_log_mutation();
