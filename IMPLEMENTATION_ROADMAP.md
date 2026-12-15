# LabLedger — Phased Implementation Roadmap (`IMPLEMENTATION_ROADMAP.md`)

> **Date:** 2026-12-15  
> **Execution Rule:** **No work begins until the project owner approves the target phase(s).** Execute one phase (or small PR slice) at a time with tests green and verified rollback steps before advancing.  
> **Cross-References:** [PROJECT_AUDIT.md](PROJECT_AUDIT.md) · [SECURITY_AUDIT.md](SECURITY_AUDIT.md) · [PERFORMANCE_AUDIT.md](PERFORMANCE_AUDIT.md) · [ARCHITECTURE_DESIGN.md](ARCHITECTURE_DESIGN.md) · [DATABASE_DESIGN.md](DATABASE_DESIGN.md)

---

## Overview Matrix

| Phase | Goal | Key Finding IDs | Est. Effort | Risk | Primary Outcome |
|---|---|---|---|---|---|
| **A** | Baseline Hygiene & CI Safety Net | `QUAL-001`, `QUAL-007` | 0.5–1 day | Low | `tsc --noEmit` exits `0`, CI gates active on every PR |
| **B** | Critical Security & Data-Minimization Fixes | `SEC-001`, `SEC-006`, `SEC-009`, `SEC-011`, `SEC-012`, `SEC-013`, `SEC-016`, `SEC-017` | 2–3 days | Low–Med | Demo mode gated, headers/CSP live, `clerkId` hidden, structured logging live |
| **C** | Database Integrity & Concurrency Hardening | `SEC-008`, `SEC-015`, `DB-001`–`DB-008`, `PERF-004`, `PERF-005` | 1.5–2 days | Medium | Real-PG guarantees for `BR-03`/`BR-05`, trigram & composite indexes, immutable `AuditLog` trigger |
| **D** | Streaming Exports, Dashboard SQL & Speed Wins | `SEC-010`, `SEC-018`, `PERF-001`–`PERF-003`, `PERF-006`, `PERF-009` | 1.5–2 days | Low–Med | Flat-memory CSV streaming, O(1) dashboard breakdown, zero hydration warnings, faster QR |
| **E** | Rate Limiting, Dependency Upgrades & Refactoring | `SEC-002`–`SEC-005`, `SEC-007`, `SEC-014`, `QUAL-002`–`QUAL-004`, `PERF-007` | 4–6 days (split PRs) | Medium–High | Zero Critical/High CVEs, mobile INP <200 ms, maintainable <400 LOC modules |
| **F** | Real-PG Integration Tests, Monitoring & DR Drill | `PERF-008`, DevOps gaps | 2–3 days | Low | Containerized PG tests, a11y smoke, prod Clerk + region pinning, verified backup restore |

---

## Phase A — Baseline Hygiene & CI Safety Net (Start First)

**Items:**
1. Fix the **8 pre-existing TypeScript errors in `tests/`** (`QUAL-001`) and add `"typecheck": "tsc --noEmit"` to `package.json`.
2. Add `.github/workflows/ci.yml` running on every PR & push to `main`: `npm ci`, `npx prisma generate`, `npm run lint`, `npm run typecheck`, `npm run test`, `npm run build`, Playwright smoke, and `npm audit --omit=dev --audit-level=high` (report-only until Phase E clears CVEs, then enforcing).
3. Add `.github/dependabot.yml` (weekly npm & GitHub Actions checks).
4. Reconcile doc drift (`QUAL-007`): restore or unlink `RULES.md` references and update `ARCHITECTURE.md` directory tree to match reality.

- **Dependencies:** None.
- **Rollback:** Revert CI/test-type PR cleanly; zero runtime impact.
- **Measurable Acceptance Criteria:**
  - `npm run typecheck`, `npm run lint`, `npm run test`, and `npm run build` all exit `0`.
  - GitHub Actions runs automatically on PRs and blocks broken builds.

---

## Phase B — Critical Security, Headers, Logging & Data Minimization

**Items:**
1. **Gate Demo Mode (`SEC-001`):** Add `ENABLE_DEMO_MODE` (default `"false"`) in `src/lib/env.ts`; return `404` from `POST /api/demo/reset` when disabled; hide `DemoCredentialsPanel` when disabled; move seed passwords to env vars; add `AbortSignal.timeout(15_000)` to `prisma/seed.ts`; rotate existing Clerk demo passwords.
2. **Security Headers & Nonce CSP (`SEC-006`):** Add `X-Frame-Options`, `X-Content-Type-Options`, `Referrer-Policy`, `Permissions-Policy`, and `HSTS` in `next.config.ts`. Roll out `Content-Security-Policy-Report-Only` in `src/middleware.ts` first, confirm zero Clerk violations, then promote to enforcing CSP.
3. **Strip `clerkId` & Paginate Users (`SEC-009`, `PERF-006`):** Apply `PUBLIC_USER_SELECT` across `user.service.ts` and `/api/users*`; add `page`/`pageSize` pagination (max `100`).
4. **Shared Request Parsing & Strict Validation (`SEC-011`, `SEC-016`, `SEC-017`):** Add `src/lib/request.ts` (`parseJsonBody` with 32 KiB limit, `parseBooleanParam`, `verifySameOrigin`, `idParamSchema`), add `.strict()` to Zod body schemas, validate `NEXT_PUBLIC_APP_URL` protocol in `src/lib/qr.ts`, and harden `auth-redirect.ts` against backslash/control-char edge cases.
5. **Structured Logging & Correlation IDs (`SEC-012`):** Add `src/lib/logger.ts`, inject `x-request-id` in middleware, log unexpected `500` errors server-side (redacting secrets/PII), return `requestId` in `500` JSON body, and stop silently swallowing DB errors in `getSidebarCounts`.
6. **Confirm & Align QR Endpoint RBAC (`SEC-013`):** Owner decision — restrict `GET /api/equipment/[id]/qr` to `LAB_ASSISTANT`+ or explicitly update `PROJECT.md` F-04.

- **Dependencies:** Phase A (CI safety net).
- **Rollback:** Feature flag `ENABLE_DEMO_MODE` toggles demo instantly; CSP starts in `Report-Only` mode.
- **Measurable Acceptance Criteria:**
  - `POST /api/demo/reset` returns `404` when `ENABLE_DEMO_MODE` is unset.
  - Zero `"clerkId"` keys in any `/api/users*` response JSON.
  - All 6 security headers verified on `/`, `/sign-in`, `/dashboard`, `/api/health`.
  - Oversized bodies (`>32 KiB`), unknown keys, invalid IDs, and backslash redirects rejected cleanly.
  - Simulated `500` logs structured JSON with `requestId` while HTTP body leaks zero stack/internal details.

---

## Phase C — Database Integrity, Indexing & Concurrency Hardening

**Items:**
1. Run read-only pre-flight duplicate checks from [DATABASE_DESIGN.md](DATABASE_DESIGN.md) Section 3 on Neon.
2. Create a **non-destructive custom SQL Prisma migration** adding:
   - Partial unique indexes for `BR-03` (`BorrowRequest_one_active_per_equipment_idx`) and `BR-05` (`BorrowRequest_one_active_per_student_equipment_idx`).
   - Functional `LOWER(...)` unique indexes on `Equipment.assetCode`, `Category.name`, `Location.name`, `User.email`.
   - Composite/ordering B-tree indexes (`DB-005`–`DB-008`).
   - `pg_trgm` GIN indexes (`PERF-004`).
   - `NOT VALID` → `VALIDATE` domain `CHECK` constraints (`DB-004`).
3. Update `borrowing.service.ts`, `maintenance.service.ts`, and `user.service.ts` to add `SELECT ... FOR UPDATE` row locks, `pg_advisory_xact_lock` for admin bootstrap, and unified `P2002 → ConflictError (409)` mapping (`SEC-008`).
4. Replace `auditLog.upsert` in `demo-seed-core.ts` with `INSERT ... ON CONFLICT ("id") DO NOTHING`, then add the `AuditLog` append-only trigger (`SEC-015`).

- **Dependencies:** Phase B (shared `prisma-errors.ts` & structured logging).
- **Rollback:** Each index/trigger can be dropped individually via `DROP INDEX` / `DROP TRIGGER` without losing any row data.
- **Measurable Acceptance Criteria:**
  - Concurrent real-PostgreSQL test firing simultaneous `approveBorrowRequest` calls results in **1 success + 1 `409 ConflictError`** (never 2 `APPROVED`).
  - Concurrent duplicate `"osc-1"` / `"OSC-1"` yields **1 success + 1 `409`**.
  - `DELETE FROM "AuditLog"` fails at the PostgreSQL layer.
  - `EXPLAIN ANALYZE` on seeded staging branch confirms index usage for all 5 hot queries.

---

## Phase D — Streaming Exports, Dashboard Aggregation & UX Fixes

**Items:**
1. **Dashboard SQL Breakdown (`PERF-002`):** Replace full-table `db.equipment.findMany(...)` in `getDashboardOperationalBreakdown` with 1 SQL `GROUP BY` aggregate + 1 `take: 5` indexed query.
2. **Streaming Cursor CSV Exports (`SEC-010`, `SEC-018`, `PERF-001`):** Refactor `report.service.ts` to narrow `select` projections, cursor-batched `ReadableStream` (`500` rows/chunk), `MAX_EXPORT_ROWS` safety cap, and allowlisted/truncated `AuditLog.metadata`.
3. **QR Generation Efficiency (`PERF-003`):** Add `format?: "png" | "svg" | "both"` to `src/lib/qr.ts`, check `getEquipmentById(id)` *before* invoking QR generation on `/equipment/[id]/page.tsx`, and add `Cache-Control: private, max-age=3600`.
4. **Fix React `#418` Hydration Warning (`PERF-009`, `QUAL-006`):** Standardize date/timezone formatting on dashboard SSR/client boundary.

- **Dependencies:** Phase C (`Equipment_isArchived_createdAt_idx` maximizes breakdown query speed).
- **Rollback:** Revert individual route/service PRs cleanly; zero schema changes.
- **Measurable Acceptance Criteria:**
  - `/dashboard` breakdown transfers constant ~10–50 rows regardless of total equipment count.
  - 50k-row CSV export test keeps Node heap flat (<15 MB delta) and returns chunked stream with zero `clerkId`.
  - 404 on `/equipment/nonexistent` executes zero QR encodings.
  - Playwright console check reports **0 hydration warnings (`#418`/`#425`)**.

---

## Phase E — Rate Limiting, Dependency Upgrades & Maintainability Refactors

Execute as **separate, isolated PRs** (never combine major dependency upgrades with refactoring):

1. **PR E1 — Edge Rate Limiting (`SEC-007`):** Configure Vercel Firewall / WAF rate-limit rules on `/api/reports/*`, `/api/equipment/*/qr`, `/api/demo/reset`, `/api/borrowings`, `/api/damage-reports`.
2. **PR E2 — Dev Test Runner Upgrade (`SEC-002`):** Upgrade `vitest` to `5.1.2+` (clears Critical `tinypool` CVEs).
3. **PR E3 — Production Validation Upgrade (`SEC-003`):** Upgrade `zod` to `4.6.7+` and compatible `@hookform/resolvers`; verify all schemas + `api-response.ts`.
4. **PR E4 — Prisma 7 Evaluation & Upgrade (`SEC-005`):** Test `prisma` + `@prisma/client` `7.10.1+` in preview branch (clears `@prisma/config` High CVEs).
5. **PR E5 — Next.js 16 Upgrade Planning (`SEC-004`):** First take latest `15.x` patch; schedule dedicated Next `16.5.1+` migration PR (replace deprecated `next lint` with ESLint CLI, verify `@clerk/nextjs` Core 3 compatibility).
6. **PR E6 — DRY Helpers & Component Splitting (`QUAL-002`, `QUAL-003`, `QUAL-008`, `PERF-007`):** Extract `apiFetch`, split `dashboard.service.ts` and monolithic client managers (`EquipmentCatalog`, `BorrowingManager`, `MaintenanceManager`, `TaxonomyManager`) with `React.memo` rows and isolated debounced search.
7. **PR E7 — Canonical HTTP Methods (`QUAL-004`, `SEC-014`):** Deprecate redundant `POST` aliases on `PATCH` transition routes with `Deprecation` header; remove in next release.

- **Dependencies:** Phases A–D complete.
- **Rollback:** Independent small PRs enable single-PR `git revert` with zero cross-coupling.
- **Measurable Acceptance Criteria:**
  - `npm audit --omit=dev --audit-level=high` exits `0` (zero High/Critical prod vulns).
  - Burst requests against throttled endpoints return `429 Too Many Requests`.
  - Mobile steady-state INP **<200 ms** on `/equipment`, `/borrowings`, `/maintenance`, `/dashboard`.
  - No core service or UI component exceeds ~400–500 LOC.

---

## Phase F — Verification Expansion, Production Hardening & DR Drill

**Items:**
1. Add real-PostgreSQL integration job in GitHub Actions (service container `postgres:16`) running migrations + concurrency tests + `AuditLog` immutability test + `BR-01`–`BR-10` verification.
2. Add `@axe-core/playwright` automated accessibility checks across main routes + manual keyboard/screen-reader pass.
3. Configure production Clerk custom domain + pin Vercel function region to match Neon region (`PERF-008`), then re-run Lighthouse benchmark (≥5 warm runs, p50/p95).
4. Wire error monitoring (Sentry/OTel) behind `src/lib/logger.ts` with alerts (`5xx > 1%`, auth-denial spikes).
5. Run first documented **Neon backup restore drill** onto a scratch branch and verify row counts + record RTO/RPO actuals.

- **Dependencies:** Phases B–E.
- **Rollback:** N/A (additive tests/infra/runbooks).
- **Measurable Acceptance Criteria:**
  - Production Lighthouse Mobile targets met: Landing LCP **<2.0 s**, Dashboard LCP **<2.5 s**, INP **<200 ms**, CLS **<0.1**.
  - Verified backup restore completed in **<1 hour RTO** with 100% row-count parity across all 7 tables.
  - Zero Critical/High findings left open in `SECURITY_AUDIT.md`.

---

## Approval Checklist Before Implementation

Please confirm which scope you want implemented first:
- [ ] **Start Phase A** (fix 8 `tsc` test errors, add `typecheck` script, CI workflow, Dependabot, doc sync)
- [ ] **Proceed to Phase B** (gate `ENABLE_DEMO_MODE`, security headers/CSP, strip `clerkId`, strict validation, structured logger, decide QR API RBAC policy `SEC-013`)
- [ ] **Confirm QR RBAC policy (`SEC-013`):** Should `GET /api/equipment/[id]/qr` be `LAB_ASSISTANT`+ only (matching `PROJECT.md` F-04), or intentionally open to signed-in `STUDENT` users?
- [ ] **Confirm `Equipment.serialNumber` uniqueness (`DB-009`):** Should non-null serial numbers be unique across equipment, or allowed to repeat?
