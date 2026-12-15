# LabLedger — Target Architecture Design (`ARCHITECTURE_DESIGN.md`)

> **Date:** 2026-12-15  
> **Architectural Style:** **Pragmatic Modular Monolith** on the existing fixed stack (Next.js 15 App Router + React 19 + TypeScript strict + Prisma + PostgreSQL/Neon + Clerk Core 3 + Vercel).  
> **Explicit Non-Goals (Right-Sizing):** Do **not** split into microservices, add Kafka/RabbitMQ queues, or deploy Redis clusters at current university-lab scale. Keep deployment, transactions, and operational overhead simple and single-repo.

---

## 1. Architectural Principles

1. **Preserve the Existing Core:** Enhance modular boundaries, security controls, DB integrity, and observability incrementally without rewriting working features or changing the approved stack.
2. **Database as Final Authority for Invariants:** Business rules `BR-03` (single active loan per item), `BR-05` (no duplicate active request per student/item), uniqueness, and `AuditLog` immutability must be enforced by **both** services and PostgreSQL constraints/locks.
3. **Fail-Closed & Least Privilege:** Opt-in `ENABLE_DEMO_MODE` (default `false`), minimal DTO projections (no `clerkId` leaks), strict body/param validation, security headers, and zero silent exception swallowing.
4. **Shared Nothing on Auth Boundaries:** Never place user- or role-specific responses in shared CDN caches. Keep Clerk isolated off the public `/` landing page for performance.
5. **Explicit Module Contracts:** One domain owns its writes and emits audit records inside the same PostgreSQL transaction (`BR-09`).

---

## 2. C4 Architecture Diagrams

### 2.1 Level 1 — System Context Diagram

```mermaid
flowchart LR
    student["Student (Phone / Desktop Browser)"]
    staff["Lab Assistant (Desktop / Tablet Browser)"]
    admin["Lab Administrator (Desktop Browser)"]

    labledger["LabLedger System (Next.js Modular Monolith)"]
    clerk["Clerk Identity Service (Core 3 Auth & MFA)"]
    neon["Neon Managed PostgreSQL (Primary Relational Store)"]
    waf["Vercel Firewall / Edge WAF (TLS, Rate Limiting, DDoS)"]
    obs["Error & Telemetry Sink (Structured Logs / Optional Sentry)"]

    student -->|"Browse, QR deep-link, request loans, report damage (HTTPS)"| waf
    staff -->|"Approve, issue, return, manage assets, export CSV (HTTPS)"| waf
    admin -->|"Manage users, taxonomy, inspect audit logs (HTTPS)"| waf
    waf --> labledger
    labledger -->|"Verify session JWT & fetch user claims (HTTPS)"| clerk
    labledger -->|"Transactional queries & aggregates (TLS / Pooled SQL)"| neon
    labledger -->|"Structured error & audit anomaly events (HTTPS)"| obs
```

### 2.2 Level 2 — Container Diagram

```mermaid
flowchart TD
    subgraph Client["Browser / Mobile Device"]
        ui["React 19 Client Islands (Forms, Tables, AccountMenu, Keyboard Shortcuts)"]
    end

    subgraph Vercel["Vercel Serverless & Edge Platform"]
        mw["Edge Middleware (src/middleware.ts: Clerk Auth, Request-ID, Nonce CSP, Safe Redirect)"]
        rsc["Next.js 15 App Router RSC Pages (Dashboard, Equipment, Borrowings, Maintenance, Admin)"]
        api["REST API Route Handlers (src/app/api/** — 27 Route Files)"]
        services["Domain Services Layer (src/server/services/**)"]
        shared["Cross-Cutting Core (env, logger, errors, request parser, csv, qr, prisma-errors)"]
    end

    subgraph External["External Managed Services"]
        clerkSvc["Clerk Auth API & Hosted UI"]
        pg["Neon PostgreSQL (Pooled App Conn + Direct Migration Conn)"]
        backups["Neon PITR + Scheduled Logical Backups"]
    end

    ui -->|"HTTPS HTML / RSC / JSON / CSV Stream"| mw
    mw --> rsc
    mw --> api
    rsc --> services
    api --> shared
    api --> services
    services --> shared
    services -->|"Prisma Client (Parameterized SQL + Row Locks)"| pg
    mw -->|"Session Verification"| clerkSvc
    pg --> backups
```

### 2.3 Level 3 — Component Diagram (Internal Modular Monolith)

```mermaid
flowchart TD
    subgraph Presentation["Presentation & Transport Layer"]
        pages["App Router Pages (RSC + Suspense Boundaries)"]
        routes["Route Handlers (parseJsonBody + idParamSchema + requireUser/requireRole)"]
        apiclient["Typed Client Helper (src/lib/api-client.ts: apiFetch)"]
    end

    subgraph Modules["Domain Modules (src/server/services/)"]
        identity["Identity & Access (user.service + auth.ts + PUBLIC_USER_SELECT)"]
        taxonomy["Taxonomy (taxonomy.service: Categories & Locations)"]
        inventory["Asset Inventory (equipment.service + qr.ts)"]
        borrowing["Borrowing Lifecycle (borrowing.service + FOR UPDATE Locks)"]
        maintenance["Damage & Repair (maintenance.service + onDamagedReturn hook)"]
        dashboard["Read Model (dashboard-summary, breakdown, activity)"]
        reporting["Reporting (report.service: Streaming Cursor CSV)"]
        audit["Audit Trail (audit.service: Append-Only Record Writer)"]
        demo["Isolated Demo Sandbox (demo-reset + demo-seed-core, gated by ENABLE_DEMO_MODE)"]
    end

    subgraph Infra["Infrastructure & Shared Kernel"]
        db["Prisma Singleton (src/lib/db.ts)"]
        env["Zod Env Validator (src/lib/env.ts)"]
        logger["Structured Logger (src/lib/logger.ts)"]
        err["AppError & ApiResponse (errors.ts + api-response.ts)"]
    end

    pages --> identity
    pages --> dashboard
    pages --> inventory
    routes --> apiclient
    routes --> identity
    routes --> taxonomy
    routes --> inventory
    routes --> borrowing
    routes --> maintenance
    routes --> reporting
    routes --> demo

    borrowing --> audit
    borrowing --> maintenance
    inventory --> audit
    taxonomy --> audit
    maintenance --> audit
    identity --> audit
    demo --> audit

    Modules --> db
    Modules --> err
    routes --> logger
    routes --> env
```

### 2.4 Level 4 — Deployment Diagram

```mermaid
flowchart LR
    dev["Developer / PR Branch"]
    gh["GitHub Repository (sathurjan-sketch/LabLedger)"]
    ci["GitHub Actions CI (Lint, Typecheck, Vitest, Real-PG Tests, Build, Playwright, npm audit)"]
    vercelBuild["Vercel Build Pipeline (prisma generate && next build)"]
    vercelProd["Vercel Prod Region (Pinned Same Region as Neon, e.g. iad1)"]
    vercelPrev["Vercel Preview Deployments (Isolated Env, ENABLE_DEMO_MODE Optional)"]
    neonMain["Neon Production Branch (PITR + Pooled URL + App Role)"]
    neonPreview["Neon Branch / Staging DB (Isolated Data)"]
    clerkProd["Clerk Production Instance (Custom Domain, No Dev Handshake)"]

    dev -->|"git push / Pull Request"| gh
    gh --> ci
    ci -->|"Checks pass on main"| vercelBuild
    ci -->|"Checks pass on PR"| vercelPrev
    vercelBuild --> vercelProd
    vercelProd --> neonMain
    vercelProd --> clerkProd
    vercelPrev --> neonPreview
```

---

## 3. Domain Module Boundaries & Refactoring Plan

To resolve oversized files (`QUAL-002`) without breaking imports:

| Module | Current File(s) | Target Structure | Ownership Rules |
|---|---|---|---|
| **Identity & Access** | `user.service.ts` (395 LOC), `auth.ts` | Keep cohesive; add `PUBLIC_USER_SELECT` & paginated `listUsers`; serialize `INITIAL_ADMIN_EMAIL` bootstrap with advisory lock | Only module writing `User`; never returns `clerkId` outside `auth.ts` |
| **Asset Inventory** | `equipment.service.ts` (534 LOC), `qr.ts` | Keep service focused on CRUD/archive/delete + `BR-02`/`BR-08`; add `format` option to `qr.ts` and check existence first | Owns `Equipment.status` transitions via explicit helper contracts |
| **Taxonomy** | `taxonomy.service.ts` (490 LOC) | Extract shared `findNameConflict` + `prisma-errors.ts` | Owns `Category` & `Location`; enforces `BR-08` delete guard |
| **Borrowing** | `borrowing.service.ts` (592 LOC) | Add `SELECT ... FOR UPDATE` row lock + map `P2002` partial unique index violations to `ConflictError` | Owns `BorrowRequest` state machine (`PENDING → APPROVED → ISSUED → RETURNED`, `REJECTED`, `CANCELLED`) |
| **Maintenance** | `maintenance.service.ts` (341 LOC) | Lock `Equipment` row before computing `remainingOpenReports` | Owns `DamageReport` lifecycle & damaged-return creation hook |
| **Dashboard Read Model** | `dashboard.service.ts` (**1,147 LOC**) | Split into `dashboard/summary.ts`, `dashboard/breakdown.ts` (SQL `GROUP BY`), `dashboard/activity.ts`, `dashboard/index.ts` barrel | Strictly read-only; no mutations |
| **Reporting** | `report.service.ts` (313 LOC) | Refactor to cursor-batched `ReadableStream` generators + metadata allowlist + `MAX_EXPORT_ROWS` | Strictly read-only; streams CSV safely via `src/lib/csv.ts` |
| **Demo Sandbox** | `demo-seed-core.ts` (**1,007 LOC**), `demo-reset.service.ts` | Split fixtures (`demo-fixtures.ts`) from seeder logic (`demo-seeder.ts`); gate runtime endpoint & UI behind `ENABLE_DEMO_MODE === "true"` | Disabled by default in production |
| **UI Feature Managers** | `TaxonomyManager` (959), `BorrowingManager` (947), `EquipmentCatalog` (915), `MaintenanceManager` (838), `EquipmentForm` (629) | Decompose each into `<Feature>Filters.tsx`, `<Feature>Table.tsx` (`React.memo` rows), `<Feature>RowActions.tsx`, lazy `<Feature>Dialog.tsx` | All network calls via `src/lib/api-client.ts` |

---

## 4. Standardized Cross-Cutting Infrastructure

### 4.1 Environment Validation (`src/lib/env.ts`)
- Validate all required env variables once via Zod (splitting `publicEnv` vs `serverEnv`).
- Add `ENABLE_DEMO_MODE` (`"true" | "false"`, default `"false"`), `MAX_EXPORT_ROWS` (default `10000`), `LOG_LEVEL` (default `"info"`), and optional `SENTRY_DSN`.
- Validate `NEXT_PUBLIC_APP_URL` uses `https://` in production (preventing silent `localhost:3000` QR labels).
- Keep build-time safe guard when `NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY` is absent in CI test builds.

### 4.2 Request Parsing & Validation (`src/lib/request.ts` + `src/lib/validations/common.ts`)
- `parseJsonBody(request, schema, { maxBytes = 32_768 })`: checks `Content-Length`, reads bounded text, handles malformed JSON as `ValidationError(400)`, checks `schema.strict()`.
- `parseBooleanParam(value, fieldName)` & `idParamSchema` (`z.string().trim().regex(/^[A-Za-z0-9_-]{1,64}$/)`).
- `verifySameOrigin(request)`: checks `Origin` against allowed app origin on cookie-authenticated mutations.
- `getRequestOrigin(headers)`: single shared helper replacing duplication in `sign-in` and `sign-up`.

### 4.3 Structured Logging & Observability (`src/lib/logger.ts`)
- Middleware injects/propagates `x-request-id` (`crypto.randomUUID()`).
- Log JSON lines: `{ ts, level, requestId, event, route, actorId?, role?, durationMs?, errorCode?, errorName?, errorMessage? }`.
- Redact keys matching `/password|secret|token|cookie|authorization|clerkId|database_url/i`.
- Return `{ error: { code, message, details, requestId } }` on `500` responses so users can quote `requestId` without seeing stack traces.
- Enhance `/api/health`: keep fast liveness (`GET /api/health`), add optional `GET /api/health?deep=1` (protected by secret header or internal monitor allowlist) running `SELECT 1` to check DB readiness.

### 4.4 Security Headers & CSP (`next.config.ts` & `src/middleware.ts`)
- Static headers in `next.config.ts`: `X-Frame-Options: DENY`, `X-Content-Type-Options: nosniff`, `Referrer-Policy: strict-origin-when-cross-origin`, `Permissions-Policy: camera=(), microphone=(), geolocation=()`, `Strict-Transport-Security`.
- Dynamic nonce CSP in `src/middleware.ts`, rolled out first as `Content-Security-Policy-Report-Only`, enumerating exact Clerk Core 3 origins (`clerk.*`, `*.clerk.accounts.dev`, `challenges.cloudflare.com` if enabled, `cdn.protect.clerk.com`), then promoted to enforcing `Content-Security-Policy`.

### 4.5 API Contract Consolidation (`PATCH` vs `POST`)
- Adopt **single canonical verb** per state-transition endpoint: `PATCH /api/borrowings/[id]/{approve,reject,issue,return,cancel}`, `PATCH /api/damage-reports/[id]/{verify,resolve}`, `PATCH /api/equipment/[id]/archive`.
- During transition window, keep `POST` alias emitting `Deprecation: true` and `Sunset` response headers while logging usage; remove once all callers & tests use `PATCH`.

### 4.6 Typed Frontend API Client (`src/lib/api-client.ts`)
- Replace duplicated raw `fetch` + `try/catch` + JSON error parsing across client managers with `apiFetch<T>(url, { method, body, signal, timeoutMs })`:
  - Supports `AbortController` cancellation for filter/search races (preventing stale search responses overwriting newer results).
  - Normalizes `{ error: { code, message, details, requestId } }` into typed `ApiClientError`.

---

## 5. Resilience, Backup & Disaster Recovery

- **Targets (Pragmatic University Lab Scale):**
  - **RPO (Recovery Point Objective):** ≤ 15 minutes (via Neon Point-in-Time Restore / WAL archiving).
  - **RTO (Recovery Time Objective):** ≤ 1 hour (restore Neon branch + update `DATABASE_URL` + smoke test).
- **Backup Schedule:**
  - Rely on Neon PITR (verify retention tier — minimum 7 days recommended; 30 days for production university records).
  - Schedule weekly encrypted logical `pg_dump` via GitHub Actions cron (or external backup job) into offsite object storage with 90-day retention.
  - Perform **quarterly restore drill** into a scratch database branch verifying row counts across all 7 tables and `AuditLog` integrity.
- **Migration Safety:** Strictly expand-and-contract non-destructive migrations (`prisma migrate deploy`); never run `db push --force-reset` or `migrate reset` against production.

---

## 6. Future Extension Points (Out of Current Scope)

Keep the modular monolith clean for future features without over-engineering today:
1. **Multi-Lab / Department Support:** If expanding beyond one faculty lab, add a `Lab` entity and nullable-then-required `labId` column across `Category`, `Location`, `Equipment`, `BorrowRequest`, `DamageReport`, and `AuditLog` (plus `UserLabMembership` join table).
2. **Preventive Calibration Schedules:** Add a dedicated `CalibrationRecord` / `MaintenanceSchedule` table linked to `Equipment` (do not overload `DamageReport` with recurring schedules).
3. **Equipment Photos / Manuals:** Add `AssetAttachment` metadata table backed by signed S3/R2 object storage URLs (never store binary blobs in PostgreSQL).
4. **Email / Due-Date Notifications:** Add an async scheduler (Vercel Cron / Inngest) reading overdue `BorrowRequest` rows using the existing `@@index([status, dueDate])` index.
5. **External Monitoring & Alerting:** Plug Sentry/OTel SDK behind `src/lib/logger.ts` and alert on `5xx > 1%` over 5 min, repeated `403` bursts, or failed backup jobs.
