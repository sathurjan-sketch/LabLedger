# LabLedger — Database Design & Hardening (`DATABASE_DESIGN.md`)

> **Date:** 2026-12-15  
> **Database Engine:** PostgreSQL (Neon Serverless) via Prisma `6.19.3`  
> **Current Schema:** [prisma/schema.prisma](prisma/schema.prisma) — 7 models, 5 enums, 5 sequential migrations (`20261212000000_init_user_audit` through `20261212130000_add_damage_reports`).  
> **Rule:** **No schema or migration files were altered during this audit.** All SQL below is a proposed non-destructive migration plan awaiting approval.

---

## 1. Current Entity-Relationship Diagram (7 Models)

```mermaid
erDiagram
    User ||--o{ BorrowRequest : "student (Restrict)"
    User ||--o{ BorrowRequest : "approvedBy (SetNull)"
    User ||--o{ BorrowRequest : "issuedBy (SetNull)"
    User ||--o{ BorrowRequest : "returnedTo (SetNull)"
    User ||--o{ DamageReport : "reportedBy (Restrict)"
    User ||--o{ DamageReport : "verifiedBy (SetNull)"
    User ||--o{ AuditLog : "actor (Restrict)"

    Category ||--o{ Equipment : "category (Restrict)"
    Location ||--o{ Equipment : "location (Restrict)"

    Equipment ||--o{ BorrowRequest : "equipment (Restrict)"
    Equipment ||--o{ DamageReport : "equipment (Restrict)"

    User {
        string id PK "cuid"
        string clerkId UK
        string email UK "case-sensitive today"
        string name
        Role role "STUDENT default"
        boolean isActive "true default"
        datetime createdAt
        datetime updatedAt
    }

    AuditLog {
        string id PK "cuid"
        string actorId FK
        string action
        string entityType
        string entityId
        json metadata "nullable"
        datetime createdAt
    }

    Category {
        string id PK "cuid"
        string name UK "case-sensitive today"
        string description "nullable"
        datetime createdAt
        datetime updatedAt
    }

    Location {
        string id PK "cuid"
        string name UK "case-sensitive today"
        string building "nullable"
        string room "nullable"
        datetime createdAt
        datetime updatedAt
    }

    Equipment {
        string id PK "cuid"
        string assetCode UK "case-sensitive today"
        string name
        string serialNumber "nullable"
        string description "nullable"
        EquipmentStatus status "AVAILABLE default"
        boolean isArchived "false default"
        string categoryId FK
        string locationId FK
        datetime createdAt
        datetime updatedAt
    }

    BorrowRequest {
        string id PK "cuid"
        string equipmentId FK
        string studentId FK
        string approvedById FK "nullable"
        string issuedById FK "nullable"
        string returnedToId FK "nullable"
        BorrowStatus status "PENDING default"
        string purpose "nullable"
        datetime dueDate
        datetime issuedAt "nullable"
        datetime returnedAt "nullable"
        ReturnCondition returnCondition "nullable"
        string returnNotes "nullable"
        string rejectionReason "nullable"
        datetime createdAt
        datetime updatedAt
    }

    DamageReport {
        string id PK "cuid"
        string equipmentId FK
        string reportedById FK
        string verifiedById FK "nullable"
        string description
        DamageStatus status "PENDING_VERIFICATION default"
        string repairNotes "nullable"
        datetime resolvedAt "nullable"
        datetime createdAt
        datetime updatedAt
    }
```

---

## 2. Integrity, Constraint & Referential Action Audit

### What Is Already Good
- Foreign key delete rules are well chosen: `onDelete: Restrict` prevents accidental orphaning of `AuditLog`, `Equipment`, `BorrowRequest` student links, and `DamageReport` reporter links; `onDelete: SetNull` preserves historical records for optional staff references (`approvedBy`, `issuedBy`, `returnedTo`, `verifiedBy`).
- Clean enum-driven state modeling (`Role`, `EquipmentStatus`, `BorrowStatus`, `ReturnCondition`, `DamageStatus`).
- Strong baseline indexes exist:
  - `User(role)`, `User(isActive)`
  - `AuditLog(entityType, entityId)`, `AuditLog(actorId)`, `AuditLog(createdAt)`
  - `Equipment(status, isArchived)`, `Equipment(categoryId)`, `Equipment(locationId)`, `Equipment(name)`
  - `BorrowRequest(equipmentId, status)`, `BorrowRequest(studentId, status)`, `BorrowRequest(status, dueDate)`
  - `DamageReport(equipmentId, status)`, `DamageReport(status)`

### Gaps Identified (ID-Mapped)

| ID | Table(s) | Gap | Consequence | Fix |
|---|---|---|---|---|
| `DB-001` | `BorrowRequest` | No partial unique index enforcing at most 1 `APPROVED`/`ISSUED` loan per `equipmentId` (`BR-03`) | Concurrent approvals can double-book an instrument | `CREATE UNIQUE INDEX ... ON "BorrowRequest" ("equipmentId") WHERE "status" IN ('APPROVED', 'ISSUED')` |
| `DB-002` | `BorrowRequest` | No partial unique index enforcing at most 1 active request (`PENDING`/`APPROVED`/`ISSUED`) per `(equipmentId, studentId)` (`BR-05`) | Double-click / race allows duplicate active requests | `CREATE UNIQUE INDEX ... ON "BorrowRequest" ("equipmentId", "studentId") WHERE "status" IN ('PENDING', 'APPROVED', 'ISSUED')` |
| `DB-003` | `User`, `Category`, `Location`, `Equipment` | `@unique` is **case-sensitive** in PostgreSQL; app checks case-insensitively via `findFirst` | Concurrent `"osc-1"` vs `"OSC-1"` (or email/category/location casing) bypasses `findFirst` | Functional unique indexes on `LOWER("assetCode")`, `LOWER("name")`, `LOWER("email")` (pre-check for existing duplicates first!) |
| `DB-004` | `BorrowRequest`, `DamageReport` | No `CHECK` constraints for state-field invariants | Corrupted/manual SQL can leave `returnedAt` null on `RETURNED` rows, or `resolvedAt` null on `RESOLVED` rows | Add `CHECK` constraints (as `NOT VALID` first, verify, then `VALIDATE CONSTRAINT`) |
| `DB-005` | `DamageReport` | Missing `@@index([reportedById, status])` and `@@index([updatedAt])` | Student dashboard/list & activity feed scan/sort unnecessary rows | Add composite & ordering B-tree indexes |
| `DB-006` | `BorrowRequest` | Missing `@@index([createdAt])` and `@@index([updatedAt])` | Default paginated borrow list & recent activity feed require sorts | Add B-tree indexes (consider `DESC` in raw SQL if desired) |
| `DB-007` | `Equipment` | Missing `@@index([isArchived, createdAt])` and trigram search indexes | Default catalog list (`isArchived = false ORDER BY createdAt DESC`) sorts; `ILIKE '%term%'` cannot use B-tree `Equipment.name` | Add `(isArchived, createdAt DESC)` B-tree + `pg_trgm` GIN indexes |
| `DB-008` | `AuditLog` | Missing `@@index([action, createdAt])` and `pg_trgm` search index; no DB-level append-only enforcement | Filtered audit exports scan more rows; compromised app credentials could `UPDATE`/`DELETE` audit rows | Add index + PostgreSQL `BEFORE UPDATE OR DELETE` trigger (plus least-privilege app role) |
| `DB-009` | `Equipment` | `serialNumber` is nullable without partial unique index or lookup index | Confirm policy: if serial numbers must be unique when present, add `WHERE "serialNumber" IS NOT NULL` unique index; otherwise add trigram index | Clarify uniqueness rule with lab owner first |
| `DB-010` | `Equipment` | Soft-delete lacks `archivedAt` / `archivedById` columns (tracked in `AuditLog` only) | Minor query ergonomics loss when filtering archive age | Optional additive columns in future phase (not required immediately) |

---

## 3. Non-Destructive Proposed Migration SQL

> **Pre-flight Safety Check:** Run duplicate-detection `SELECT` queries **before** applying unique indexes (`DB-001`–`DB-003`) or `CHECK` constraints (`DB-004`). Use `CREATE INDEX CONCURRENTLY` outside a transaction block when deploying to large live tables so reads/writes are never blocked.

```sql
-- ============================================================================
-- Migration Step 1: Pre-flight Duplicate Detection (RUN READ-ONLY FIRST)
-- ============================================================================
-- BR-03 check (expect 0 rows):
SELECT "equipmentId", COUNT(*)
FROM "BorrowRequest"
WHERE "status" IN ('APPROVED', 'ISSUED')
GROUP BY "equipmentId" HAVING COUNT(*) > 1;

-- BR-05 check (expect 0 rows):
SELECT "equipmentId", "studentId", COUNT(*)
FROM "BorrowRequest"
WHERE "status" IN ('PENDING', 'APPROVED', 'ISSUED')
GROUP BY "equipmentId", "studentId" HAVING COUNT(*) > 1;

-- Case-insensitive uniqueness checks (expect 0 rows each):
SELECT LOWER("assetCode"), COUNT(*) FROM "Equipment" GROUP BY 1 HAVING COUNT(*) > 1;
SELECT LOWER("name"), COUNT(*) FROM "Category" GROUP BY 1 HAVING COUNT(*) > 1;
SELECT LOWER("name"), COUNT(*) FROM "Location" GROUP BY 1 HAVING COUNT(*) > 1;
SELECT LOWER("email"), COUNT(*) FROM "User" GROUP BY 1 HAVING COUNT(*) > 1;

-- ============================================================================
-- Migration Step 2: Partial & Functional Unique Indexes (DB-001 .. DB-003)
-- Note: Use Prisma custom SQL migration; Prisma schema cannot natively
-- express partial/functional indexes, so keep them documented in migration SQL.
-- ============================================================================
CREATE UNIQUE INDEX IF NOT EXISTS "BorrowRequest_one_active_per_equipment_idx"
  ON "BorrowRequest" ("equipmentId")
  WHERE "status" IN ('APPROVED', 'ISSUED');

CREATE UNIQUE INDEX IF NOT EXISTS "BorrowRequest_one_active_per_student_equipment_idx"
  ON "BorrowRequest" ("equipmentId", "studentId")
  WHERE "status" IN ('PENDING', 'APPROVED', 'ISSUED');

CREATE UNIQUE INDEX IF NOT EXISTS "Equipment_assetCode_lower_key"
  ON "Equipment" (LOWER("assetCode"));

CREATE UNIQUE INDEX IF NOT EXISTS "Category_name_lower_key"
  ON "Category" (LOWER("name"));

CREATE UNIQUE INDEX IF NOT EXISTS "Location_name_lower_key"
  ON "Location" (LOWER("name"));

CREATE UNIQUE INDEX IF NOT EXISTS "User_email_lower_key"
  ON "User" (LOWER("email"));

-- ============================================================================
-- Migration Step 3: Query-Driven B-Tree Indexes (DB-005 .. DB-008)
-- ============================================================================
CREATE INDEX IF NOT EXISTS "Equipment_isArchived_createdAt_idx"
  ON "Equipment" ("isArchived", "createdAt" DESC);

CREATE INDEX IF NOT EXISTS "BorrowRequest_createdAt_idx"
  ON "BorrowRequest" ("createdAt" DESC);

CREATE INDEX IF NOT EXISTS "BorrowRequest_updatedAt_idx"
  ON "BorrowRequest" ("updatedAt" DESC);

CREATE INDEX IF NOT EXISTS "DamageReport_reportedById_status_idx"
  ON "DamageReport" ("reportedById", "status");

CREATE INDEX IF NOT EXISTS "DamageReport_updatedAt_idx"
  ON "DamageReport" ("updatedAt" DESC);

CREATE INDEX IF NOT EXISTS "AuditLog_action_createdAt_idx"
  ON "AuditLog" ("action", "createdAt" DESC);

-- ============================================================================
-- Migration Step 4: Trigram Search Indexes (PERF-004 — optional extension)
-- Confirm pg_trgm is permitted on Neon PostgreSQL (supported by default).
-- ============================================================================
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

-- ============================================================================
-- Migration Step 5: Domain Invariant CHECK Constraints (DB-004)
-- Added NOT VALID first to avoid long table locks, then validated cleanly.
-- ============================================================================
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

-- ============================================================================
-- Migration Step 6: DB-Level AuditLog Immutability (SEC-015)
-- NOTE: Requires replacing auditLog.upsert in demo-seed-core.ts with
-- INSERT ... ON CONFLICT ("id") DO NOTHING before enabling!
-- ============================================================================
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
```

---

## 4. Transactional Locking Patterns (Companion to Indexes)

In addition to partial unique indexes (`DB-001`, `DB-002`), lock the parent `Equipment` row inside `$transaction` to eliminate race conditions in `borrowing.service.ts` and `maintenance.service.ts`:

```sql
-- Executed via Prisma parameterized tagged template:
-- tx.$queryRaw`SELECT id, status, "isArchived" FROM "Equipment" WHERE id = ${equipmentId} FOR UPDATE`
```

- **Applied in:** `approveBorrowRequest`, `issueBorrowRequest`, `returnBorrowRequest`, `createDamageReport`, `verifyDamageReport`, `resolveDamageReport`.
- **Advisory lock for `INITIAL_ADMIN_EMAIL` bootstrap (`syncClerkUser`):** `SELECT pg_advisory_xact_lock(hashtext('labledger_bootstrap_admin'))` inside `$transaction` before counting existing `ADMIN` users.
- **Dashboard SQL Aggregate (`PERF-002`):** Replace full-table `db.equipment.findMany(...)` in `getDashboardOperationalBreakdown` with:
  ```sql
  SELECT c.id, c.name,
         COUNT(e.id)::int AS total,
         COUNT(e.id) FILTER (WHERE e.status = 'AVAILABLE')::int AS available
  FROM "Category" c
  LEFT JOIN "Equipment" e
    ON e."categoryId" = c.id AND e."isArchived" = false
  GROUP BY c.id, c.name
  ORDER BY c.name ASC;
  ```
  Paired with one `db.equipment.findMany({ where: { isArchived: false }, orderBy: { createdAt: "desc" }, take: 5, select: ... })`.

---

## 5. `EXPLAIN ANALYZE` Verification Queries (Post-Migration)

Run against a staging/Neon branch seeded with ≥10,000 synthetic `Equipment` and ≥50,000 `BorrowRequest` / `AuditLog` rows (never run heavy synthetic seeds against production):

1. Default inventory catalog page 1 (`WHERE "isArchived" = false ORDER BY "createdAt" DESC LIMIT 20`) — expect `Index Scan using Equipment_isArchived_createdAt_idx`.
2. Substring search (`WHERE "isArchived" = false AND "name" ILIKE '%oscilloscope%'`) — expect `Bitmap Index Scan using Equipment_name_trgm_idx`.
3. Student open damage reports (`WHERE "reportedById" = $1 AND "status" = 'PENDING_VERIFICATION'`) — expect `Index Scan using DamageReport_reportedById_status_idx`.
4. Dashboard category breakdown `GROUP BY` — expect <15 ms execution, zero full `Equipment` heap transfer to Node.
5. Recent activity (`ORDER BY "updatedAt" DESC LIMIT 10`) — expect `Index Scan` on `BorrowRequest_updatedAt_idx` and `DamageReport_updatedAt_idx`.

---

## 6. Archival, Retention & Backup Policy

| Table | Growth Profile | Retention | Strategy |
|---|---|---|---|
| `Equipment` | Low (hundreds–10k) | Indefinite | Soft-archive via `isArchived = true` (never hard-delete historical assets per `BR-08`) |
| `BorrowRequest` | Medium (10k–200k/yr) | ≥ 5 years | Index + cursor export; if >5M rows, partition yearly by `createdAt` |
| `DamageReport` | Low–Medium | ≥ 5 years | Retain for maintenance history & warranty audits |
| `AuditLog` | Medium–High (50k–1M/yr) | ≥ 7 years (university compliance) | Keep immutable hot 2 years; archive older partitions to cold S3/Parquet if >10M rows |
| **Backups (Neon)** | Full DB | PITR ≥ 7–30 days + weekly encrypted `pg_dump` (90 days offsite) | Verify via quarterly restore drill onto isolated Neon branch |
