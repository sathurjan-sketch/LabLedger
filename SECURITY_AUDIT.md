# LabLedger — Application Security Audit (`SECURITY_AUDIT.md`)

> **Audit Date:** 2026-12-15  
> **Scope:** Full-stack source code (`src/`, `prisma/`), `package.json` / `npm audit --json`, auth/RBAC boundaries, business rules (`BR-01`–`BR-10`), API handlers, exports, headers, and threat model.  
> **Note:** No source code, schema, or `.env*` file was modified, and **`.env.local` was never read**. Hardcoded demo credential *values* are intentionally omitted from this report.

---

## 1. Executive Risk Summary

| Severity | Count | Key Themes |
|---|---|---|
| **Critical** | **2** | Un-gated public demo credentials + `POST /api/demo/reset` (`SEC-001`); Dev dependency `vitest`/`tinypool` RCE gadgets (`SEC-002`) |
| **High** | **6** | `zod` DoS CVE (`SEC-003`), `next`/`postcss` CVEs (`SEC-004`), `prisma` CLI transitive CVEs (`SEC-005`), missing HTTP security headers/CSP (`SEC-006`), missing rate limiting (`SEC-007`), TOCTOU race conditions on `BR-03`/`BR-05`/uniqueness/maintenance (`SEC-008`) |
| **Medium** | **6** | `clerkId` exposure & unbounded `/api/users` (`SEC-009`), unbounded CSV exports (`SEC-010`), missing body limits/`.strict()`/`[id]` validation (`SEC-011`), silent 500 logging/correlation IDs (`SEC-012`), QR endpoint RBAC mismatch vs spec (`SEC-013`), dual `PATCH`/`POST` methods & CSRF defense-in-depth (`SEC-014`) |
| **Low** | **4** | DB-level `AuditLog` immutability (`SEC-015`), `NEXT_PUBLIC_APP_URL` QR validation & fail-fast env schema (`SEC-016`), open-redirect backslash/encoding test edge cases (`SEC-017`), `AuditLog` JSON `metadata` CSV minimization (`SEC-018`) |

---

## 2. Verified Existing Security Controls (Strengths)

| Control | Evidence | Status |
|---|---|---|
| Server-side authentication & RBAC on all protected pages/APIs | `src/lib/auth.ts` (`requireUser`, `requireRole`, `isActive` enforcement); verified statically across all 27 API routes by `tests/integration/security-rbac.test.ts` | **Strong** |
| Zero XSS / code-execution sinks in `src/` | Static scan confirmed zero `dangerouslySetInnerHTML`, `eval`, `new Function`, `$queryRawUnsafe`, `$executeRawUnsafe` | **Strong** |
| Parameterized SQL | `dashboard.service.ts` uses Prisma tagged template `$queryRaw` (no string interpolation) | **Strong** |
| CSV formula-injection neutralization | `src/lib/csv.ts` prefixes cells starting with `=`, `+`, `-`, `@`, `\t`, `\r` with `'` and applies RFC 4180 quoting | **Strong** |
| Safe client error boundaries & API errors | `src/lib/api-response.ts:130-139`, `src/app/global-error.tsx`, `src/app/(dashboard)/error.tsx` never leak `error.stack` or raw Prisma errors | **Strong** |
| Self-lockout prevention (`BR-10`) | `src/server/services/user.service.ts:335+` blocks admins from modifying own role/status | **Strong** |
| Authenticated response cache isolation | `no-store` / `dynamic = "force-dynamic"` and no shared `unstable_cache` for user/role data | **Strong** |
| Open-redirect baseline protection | `src/lib/auth-redirect.ts` restricts post-auth redirects to internal relative paths or matching `currentOrigin` | **Good** (see `SEC-017`) |
| Secrets hygiene in Git | `git ls-files` shows only `.env.example` tracked; `.env.local` ignored | **Strong** |
| `poweredByHeader: false` | `next.config.ts:5` suppresses `X-Powered-By: Next.js` | **Good** |

---

## 3. Detailed Security Findings

### `SEC-001` — Un-gated Demo Mode, Hardcoded Credentials & Unrestricted Reset Endpoint
- **Severity:** **Critical** (in any non-portfolio/production deployment)
- **OWASP / CWE:** A07:2021 Identification & Authentication Failures · CWE-798 (Hard-coded Credentials) · CWE-284
- **Affected File(s):**
  - `src/components/features/auth/DemoCredentialsPanel.tsx:13-32`
  - `src/server/services/demo-seed-core.ts:23-54`
  - `src/app/api/demo/reset/route.ts:6-28`
  - `prisma/seed.ts:98,124` (`skip_password_checks: true`)
- **Root Cause:** Plaintext credentials for `ADMIN`, `LAB_ASSISTANT`, and `STUDENT` demo accounts are embedded directly in client-rendered TSX and server seed code, and `POST /api/demo/reset` checks only `requireRole("ADMIN")` with **no** `ENABLE_DEMO_MODE === "true"` environment flag.
- **Impact:** Anyone visiting `/sign-in` can authenticate as `ADMIN` (via published demo credentials) and call `POST /api/demo/reset` to revert core `LL-*` inventory, alter active loan state on seeded assets, and restore demo roles/active flags. If this branch is ever deployed for a real university lab without removing demo credentials, complete administrative takeover occurs immediately.
- **Recommended Fix:**
  1. Introduce strict opt-in flag `ENABLE_DEMO_MODE` (default `"false"` in `src/lib/env.ts`).
  2. Return `404 Not Found` (or `403`) in `POST /api/demo/reset` unless `process.env.ENABLE_DEMO_MODE === "true"`.
  3. Render `DemoCredentialsPanel` **only** when `process.env.ENABLE_DEMO_MODE === "true"` (and read display values from server-only env vars for portfolio deployments — never commit passwords to git for real environments).
  4. Move `prisma/seed.ts` passwords to `DEMO_ADMIN_PASSWORD`, `DEMO_STAFF_PASSWORD`, `DEMO_STUDENT_PASSWORD` env vars, remove `skip_password_checks: true` outside CI/test fixtures, and add `AbortSignal.timeout(15_000)` to external Clerk `fetch` calls in `prisma/seed.ts`.
  5. Rotate the existing Clerk demo passwords once migrated to env vars.
- **Verification Test:** Integration test asserting `POST /api/demo/reset` returns `404` when `ENABLE_DEMO_MODE` is unset or `"false"`; E2E test confirming `/sign-in` omits `DemoCredentialsPanel` when demo mode is off.

---

### `SEC-002` — Critical Dev Dependency Vulnerabilities (`vitest` / `tinypool`)
- **Severity:** **Critical** (dev/CI scope — does not execute in Vercel runtime bundle)
- **OWASP / CWE:** A06:2021 Vulnerable and Outdated Components · CWE-1321, CWE-94, CWE-22
- **Affected File(s):** `package.json:46` (`"vitest": "^3.2.0"`, installed `3.2.7`)
- **Root Cause:** Outdated `vitest 3.x` pulls `tinypool <=2.1.1` and `@vitest/mocker <=4.1.11`.
- **Impact:** Compromised/malicious test fixtures or dev-server exposure could trigger prototype-pollution-to-RCE or path traversal on developer workstations / CI runners.
- **Recommended Fix:** Upgrade `vitest` to patched release (`5.1.2` per `npm audit`, or latest non-vulnerable line after verifying `vitest.config.ts` compatibility in a dedicated branch/PR).
- **Verification Test:** `npm audit --json` shows zero `tinypool`/`@vitest/mocker`/`vitest` advisories; `npm run test` passes 100%.

---

### `SEC-003` — High Production Dependency Vulnerability (`zod <4.6.6` Memory Exhaustion)
- **Severity:** **High** (Direct **production** dependency)
- **OWASP / CWE:** A06:2021 · API4:2023 Unrestricted Resource Consumption · CWE-770
- **Affected File(s):** `package.json:30` (`"zod": "^3.24.4"`, installed `3.25.76`)
- **Root Cause:** `GHSA-mrhx-c7xc-m3w5` (CVSS 7.5) allows memory exhaustion when validating oversized constrained collections in Zod `<4.6.6`.
- **Impact:** Crafted large JSON payloads hitting API route validators could spike Node.js heap usage and degrade/crash serverless invocations.
- **Recommended Fix:**
  - Short-term mitigation: Enforce strict request body size limits (`parseJsonBody`, e.g., 32 KiB default) and `.max()` bounds on all strings/arrays before calling `safeParse()`.
  - Permanent fix: Upgrade `zod` to `>=4.6.7` alongside a compatible `@hookform/resolvers` version (test all 5 schemas and `api-response.ts` `ZodError` extraction carefully — note `src/lib/api-response.ts:44-53` already uses duck-typed `ZodErrorLike`, which eases migration).
- **Verification Test:** `npm audit --omit=dev` shows zero `zod` advisories; unit tests verify oversized payloads fail fast with `413`/`400`.

---

### `SEC-004` — High Build/Transitive Vulnerabilities (`next` / bundled `postcss <=8.5.22`)
- **Severity:** **High** (via `postcss`; `next` flagged Moderate)
- **OWASP / CWE:** A06:2021 · CWE-22, CWE-200, CWE-79
- **Affected File(s):** `package.json:23` (`"next": "^15.5.0"`, installed `15.5.29`), nested `node_modules/next/node_modules/postcss`
- **Root Cause:** `next 15.5.29` bundles `postcss <=8.5.22` containing 4 advisories (`GHSA-r28c-9q8g-f849` CVSS 7.5, `GHSA-6g55-p6wh-862q` CVSS 7.5, `GHSA-qx2v-qp2m-jg93` CVSS 6.1, `GHSA-fxqj-rqcc-2cmp` Moderate). Primary risk is at build/tooling time via untrusted CSS/source maps — LabLedger does not accept user-supplied CSS at runtime, lowering real-world exploitability.
- **Impact:** Low immediate runtime exploitability in LabLedger, but fails automated vulnerability gates and carries build-time file-disclosure/XSS risk if third-party CSS is processed.
- **Recommended Fix:** Track Next.js `15.x` security patches first; plan controlled major migration to `next@16.5.1+` (including migrating away from deprecated `next lint` and verifying `@clerk/nextjs` Core 3 compatibility).
- **Verification Test:** `npm audit --omit=dev` clears `postcss`/`next` advisories; full build + Vitest + Playwright suite green.

---

### `SEC-005` — High Dev/CLI Dependency Vulnerabilities (`prisma` / `@prisma/config`)
- **Severity:** **High** (CLI/dev scope via `@prisma/config`)
- **OWASP / CWE:** A06:2021 · CWE-674 (`deepmerge-ts`), CWE-1333 (`effect` ReDoS)
- **Affected File(s):** `package.json:43` (`"prisma": "^6.19.0"`, installed `6.19.3`)
- **Root Cause:** `prisma 6.19.x` depends on `@prisma/config`, pulling `deepmerge-ts <8.0.0` (`GHSA-ggr8-5vv4-36mx`) and `effect <=3.22.0` (`GHSA-7589-6fvf-x4pw`).
- **Impact:** Build/CLI-time stack exhaustion or ReDoS exposure only (not executed in user-facing API handlers unless `@prisma/config` is invoked on untrusted input).
- **Recommended Fix:** Plan coordinated major upgrade of `prisma` + `@prisma/client` to `7.10.1+` once compatible with PostgreSQL migrations and Vercel build pipeline (test thoroughly in preview environment).
- **Verification Test:** `npm audit` clears `@prisma/config`, `deepmerge-ts`, and `effect`; `prisma validate`, `prisma migrate status`, and integration tests pass.

---

### `SEC-006` — Missing HTTP Security Headers & Content Security Policy
- **Severity:** **High**
- **OWASP / CWE:** A05:2021 Security Misconfiguration · CWE-693, CWE-1021
- **Affected File(s):** `next.config.ts:1-18`, `src/middleware.ts:1-39`
- **Root Cause:** Zero security response headers (`Content-Security-Policy`, `X-Frame-Options`, `X-Content-Type-Options`, `Referrer-Policy`, `Permissions-Policy`, `Strict-Transport-Security`) are configured. Earlier Playwright runs also noted browser fallback warning: `Note that 'script-src' was not explicitly set, so 'default-src' is used as a fallback.`
- **Impact:** Increased clickjacking exposure, weaker defense-in-depth against XSS or MIME-sniffing, and excessive browser feature permissions (camera/mic/geolocation not restricted — note camera only needed if future in-app QR scanner is added).
- **Recommended Fix:**
  - Add static headers in `next.config.ts` `headers()` for `/(.*)`:
    - `X-Frame-Options: DENY`
    - `X-Content-Type-Options: nosniff`
    - `Referrer-Policy: strict-origin-when-cross-origin`
    - `Permissions-Policy: camera=(), microphone=(), geolocation=()`
    - `Strict-Transport-Security: max-age=63072000; includeSubDomains; preload` (HTTPS prod)
  - Implement nonce-based (or Clerk-compatible allowlisted) `Content-Security-Policy` in `src/middleware.ts` starting in `Content-Security-Policy-Report-Only` mode to verify Clerk JS/Protect origins before enforcing.
- **Verification Test:** Playwright/curl header test asserts all 6 headers exist on `/`, `/sign-in`, `/dashboard`, and `/api/health`; zero CSP violations during E2E flows.

---

### `SEC-007` — Missing Rate Limiting & Abuse Protection
- **Severity:** **High**
- **OWASP / CWE:** API4:2023 Unrestricted Resource Consumption · A04:2021 Insecure Design · CWE-770, CWE-799
- **Affected File(s):** All `src/app/api/**/route.ts` (highest priority: `GET /api/reports/*`, `GET /api/equipment/[id]/qr`, `POST /api/demo/reset`, `POST /api/borrowings`, `POST /api/damage-reports`)
- **Root Cause:** No request throttling exists at middleware, edge, or route-handler level.
- **Impact:** An authenticated user (or attacker using demo credentials) can hammer CSV exports or QR generation endpoints to saturate Neon PostgreSQL connections, exhaust serverless compute quota, or spam borrow/damage records.
- **Recommended Fix:**
  - Start pragmatically with **Vercel Firewall / WAF rate-limit rules** (zero new app infrastructure, works at edge before hitting serverless/DB).
  - Add lightweight per-user token/window limits only for high-cost endpoints (CSV exports, demo reset, QR generation) via a clean `RateLimiter` interface so Upstash/Redis can be plugged in *if and when* multi-region enforcement exceeds WAF capabilities.
- **Verification Test:** Burst test confirms excess requests receive HTTP `429 Too Many Requests` with `Retry-After` header.

---

### `SEC-008` — Concurrency / TOCTOU Race Conditions on Core Business Rules (`BR-03`, `BR-05`, Uniqueness, Damage Resolution, Admin Bootstrap)
- **Severity:** **High**
- **OWASP / CWE:** A04:2021 Insecure Design · CWE-362 (Concurrent Execution / Race Condition)
- **Affected File(s):**
  - `src/server/services/borrowing.service.ts:183` (`createBorrowRequest` — `BR-05`), `:298` (`approveBorrowRequest` — `BR-03`), `:413` (`issueBorrowRequest`)
  - `src/server/services/equipment.service.ts:237,311` (case-insensitive `assetCode` check)
  - `src/server/services/taxonomy.service.ts:124,172,315,366` (case-insensitive `name` check)
  - `src/server/services/maintenance.service.ts:272` (`resolveDamageReport` — `remainingOpenReports` count vs concurrent `createDamageReport`)
  - `src/server/services/user.service.ts:100,143,173` (`syncClerkUser` — `existingAdminCount === 0` check)
- **Root Cause:** All transactions run at PostgreSQL's default `READ COMMITTED` isolation without row-level locks (`SELECT ... FOR UPDATE`) or enforcing database partial/functional unique indexes. Application-level `findFirst`/`count` checks can both succeed for concurrent transactions.
- **Impact:**
  - Two simultaneous approvals for the same equipment item can **both** become `APPROVED` (`BR-03` double-booking).
  - A student double-clicking/scripting can create duplicate active requests for the same asset (`BR-05`).
  - Concurrent `"osc-1"` and `"OSC-1"` inserts can create case-variant duplicates.
  - Resolving a damage report concurrently with a new damage submission can prematurely set equipment back to `AVAILABLE`.
  - Concurrent initial admin sign-ins could race on `adminCount === 0` (mitigated slightly by `INITIAL_ADMIN_EMAIL` check, still non-atomic).
- **Recommended Fix:**
  1. Add PostgreSQL **partial unique indexes** (see [DATABASE_DESIGN.md](DATABASE_DESIGN.md) Section 4) for `BR-03` and `BR-05`, and functional `LOWER(...)` unique indexes for `assetCode`, `Category.name`, `Location.name`, and `User.email`. Map Prisma `P2002` violations to `ConflictError (409)`.
  2. Acquire `SELECT id, status FROM "Equipment" WHERE id = $1 FOR UPDATE` inside `approveBorrowRequest`, `issueBorrowRequest`, `createDamageReport`, and `resolveDamageReport`.
  3. Serialize `syncClerkUser` bootstrap via `pg_advisory_xact_lock(...)` when `INITIAL_ADMIN_EMAIL` matches.
- **Verification Test:** Real-PostgreSQL integration test firing `Promise.all([approveBorrowRequest(staff, req1), approveBorrowRequest(staff, req2)])` asserts exactly 1 succeeds and 1 throws `ConflictError (409)`.

---

### `SEC-009` — Exposure of Internal Provider Identifier (`clerkId`) & Unbounded `/api/users`
- **Severity:** **Medium**
- **OWASP / CWE:** API3:2023 Broken Object Property Level Authorization (Excessive Data Exposure) · CWE-200
- **Affected File(s):** `src/server/services/user.service.ts:264,307,335`, `src/app/api/users/me/route.ts`, `src/app/api/users/route.ts`, `src/app/api/users/[id]/route.ts`
- **Root Cause:** `listUsers`, `updateOwnProfile`, and `updateUserByAdmin` return full Prisma `User` rows **including `clerkId`** (Clerk's internal identity key). By contrast, `borrowing.service.ts` and `maintenance.service.ts` properly omit `clerkId`. `GET /api/users` also has no pagination.
- **Impact:** Leaks internal authentication provider identifiers unnecessarily to browsers/API consumers and allows unbounded user-list queries.
- **Recommended Fix:** Define `PUBLIC_USER_SELECT = { id: true, email: true, name: true, role: true, isActive: true, createdAt: true, updatedAt: true }` for all API responses and add pagination (`page`, `pageSize` max `100`) to `listUsers` / `GET /api/users`.
- **Verification Test:** Route tests assert `"clerkId" in json.data === false` (and `!("clerkId" in item)` for list items) and verify `pageSize` clamping.

---

### `SEC-010` — Unbounded In-Memory CSV Exports & Full Relation Over-Fetching
- **Severity:** **Medium**
- **OWASP / CWE:** API4:2023 Unrestricted Resource Consumption · CWE-400, CWE-770
- **Affected File(s):** `src/server/services/report.service.ts:44-115` (and full 313-line file), `src/app/api/reports/{inventory,borrowings,audit-logs}/route.ts`
- **Root Cause:** Export queries execute unbounded `findMany()` with full `include: { student: true, approvedBy: true, ... }` (loading unnecessary columns including `clerkId` into RAM), concatenate the entire CSV string in memory, and send it in one buffered response.
- **Impact:** At 50k–100k borrow/audit rows, export requests can exceed serverless RAM/timeout limits (`504`/`500`) and amplify DB read load.
- **Recommended Fix:** Use explicit narrow `select` projections, enforce a `MAX_EXPORT_ROWS` safety cap (e.g., `10_000` with explicit `400` or date-range filter prompt), and migrate exports to chunked `ReadableStream` responses (cursor pagination batches of `500` rows).
- **Verification Test:** Integration test verifies export rejects/caps beyond threshold and streams chunks with `Transfer-Encoding: chunked`, never reading `clerkId`.

---

### `SEC-011` — Missing Request Body Size Limits, `.strict()` Schemas & Route `[id]` Validation
- **Severity:** **Medium**
- **OWASP / CWE:** A03:2021 Injection / Input Validation · API8:2023 Security Misconfiguration · CWE-20
- **Affected File(s):** All mutating routes (`request.json()`), all `src/lib/validations/*.schema.ts`, all `[id]` route handlers, `src/app/api/reports/inventory/route.ts:38-46`
- **Root Cause:** No handler inspects `Content-Length` / enforces byte limits before `request.json()`; Zod object schemas do not use `.strict()`; dynamic `[id]` params and `categoryId`/`locationId` report filters are passed directly to Prisma without length/format validation. *(Note: seeded records use non-CUID IDs like `seed_borrow_*`, so use `/^[A-Za-z0-9_-]{1,64}$/` until/unless IDs are normalized to CUIDs.)*
- **Impact:** Oversized JSON bodies worsen `SEC-003` risk; malformed IDs waste DB round-trips instead of failing fast with `400`.
- **Recommended Fix:** Create `parseJsonBody(request, schema, { maxBytes: 32_768 })` and `idParamSchema` (`z.string().trim().regex(/^[A-Za-z0-9_-]{1,64}$/)`); append `.strict()` to all request body Zod schemas.
- **Verification Test:** Integration tests send >32 KiB body (`413`/`400`), unknown extra JSON key (`400`), and invalid ID containing special chars (`400`).

---

### `SEC-012` — Lack of Structured Server-Side Error Logging & Request Correlation IDs
- **Severity:** **Medium**
- **OWASP / CWE:** A09:2021 Security Logging and Monitoring Failures · CWE-778
- **Affected File(s):** `src/lib/api-response.ts:130-139`, `src/app/(dashboard)/layout.tsx` (silent `catch` in sidebar counts)
- **Root Cause:** Unexpected errors caught by `handleApiError()` return a safe generic `500` JSON body without logging the error, metadata, or a `requestId` server-side.
- **Impact:** Security incidents (repeated 403/401/500 spikes, DB outages, tampering attempts) cannot be diagnosed, alerted on, or correlated with user reports.
- **Recommended Fix:** Generate/propagate `x-request-id` in middleware, add `src/lib/logger.ts` emitting structured JSON logs (redacting PII/tokens/cookies/secrets), log unexpected errors & auth-denial anomalies server-side, return `requestId` in `500` JSON response body for support triage, and configure error monitoring (e.g., Sentry/OTel).
- **Verification Test:** Unit test confirms `handleApiError(new Error("boom"))` logs structured JSON with `requestId` while HTTP response hides `"boom"` and stack trace.

---

### `SEC-013` — Authorization Policy Drift on `GET /api/equipment/[id]/qr`
- **Severity:** **Medium** (Low-to-Medium policy ambiguity)
- **OWASP / CWE:** A01:2021 Broken Access Control · CWE-863
- **Affected File(s):** `src/app/api/equipment/[id]/qr/route.ts:13`
- **Root Cause:** `PROJECT.md` F-04 specifies printable QR codes for Lab Assistants/Admins, and `/equipment/[id]/print/page.tsx` enforces `requireRole("LAB_ASSISTANT")`, yet `GET /api/equipment/[id]/qr` only enforces `requireUser()` (allowing `STUDENT` to download PNG + SVG payloads).
- **Impact:** Minor privilege mismatch relative to written requirements (QR encodes only non-secret URL `/equipment/[id]`, so confidentiality impact is low, though staff-only UX policy is inconsistent).
- **Recommended Fix:** Confirm intended policy with project owner: either restrict `GET /api/equipment/[id]/qr` to `requireRole("LAB_ASSISTANT")` (and skip `generateEquipmentQr()` on `/equipment/[id]/page.tsx` for students) **or** update `PROJECT.md` to explicitly permit student QR viewing.
- **Verification Test:** RBAC test asserts `STUDENT` receives `403` (if staff-only) or documented `200` (if intentionally public to authenticated users).

---

### `SEC-014` — Redundant Dual `PATCH`/`POST` Handlers & Explicit Origin Verification
- **Severity:** **Medium** (Hardening / API hygiene)
- **OWASP / CWE:** A05:2021 · CWE-352 (CSRF defense-in-depth)
- **Affected File(s):** `src/app/api/borrowings/[id]/{approve,cancel,issue,reject,return}/route.ts`, `src/app/api/damage-reports/[id]/{resolve,verify}/route.ts`, `src/app/api/equipment/[id]/archive/route.ts`
- **Root Cause:** Each action route exports both `PATCH` and `POST`; no shared `verifySameOrigin(request)` helper supplements Clerk's cookie/SameSite protections on state-changing requests.
- **Impact:** Larger API surface, unclear REST semantics, slightly weaker CSRF defense-in-depth if cookie flags ever drift.
- **Recommended Fix:** Standardize on one HTTP verb (`PATCH`) per transition endpoint (deprecate `POST` alias) and enforce `Origin` header check against `APP_URL` / `request.nextUrl.origin` in `parseJsonBody`/state-changing middleware when cookies are present.
- **Verification Test:** Route test asserts cross-origin `Origin: https://evil.example` on mutating endpoint returns `403`.

---

### `SEC-015` — Database-Level `AuditLog` Immutability Not Enforced
- **Severity:** **Low**
- **OWASP / CWE:** A09:2021 · CWE-778 / Tamper resistance
- **Affected File(s):** `prisma/schema.prisma:66-80`, `src/server/services/demo-seed-core.ts:966`
- **Root Cause:** Append-only semantics are enforced only at the TypeScript service layer (no `UPDATE`/`DELETE` APIs), and `demo-seed-core.ts` uses `auditLog.upsert`.
- **Impact:** If app DB credentials are compromised or an operator runs an erroneous SQL query, `AuditLog` rows can be altered or deleted undetected.
- **Recommended Fix:** Add PostgreSQL trigger rejecting `UPDATE`/`DELETE` on `"AuditLog"` (with separate migration/seed policy — e.g., `INSERT ... ON CONFLICT DO NOTHING` in seeds instead of `upsert`, and separate least-privilege app DB role lacking `UPDATE`/`DELETE` on `"AuditLog"`).
- **Verification Test:** DB integration test confirms `DELETE FROM "AuditLog"` raises a permission/trigger error.

---

### `SEC-016` — Missing Fail-Fast Env Validation & Unvalidated QR Base URL
- **Severity:** **Low**
- **OWASP / CWE:** A05:2021 · CWE-15
- **Affected File(s):** `src/lib/qr.ts:5-15`, `src/lib/auth.ts`, `src/server/services/user.service.ts`
- **Root Cause:** `NEXT_PUBLIC_APP_URL` is read directly with silent fallback to `http://localhost:3000` and no protocol validation (`https:` / `http:` allowlist).
- **Impact:** Misconfigured production env could silently mint printable QR labels pointing to `localhost:3000` (or malformed URLs).
- **Recommended Fix:** Add `src/lib/env.ts` validated via Zod (distinguishing build-time vs runtime vars; failing loudly in production if `NEXT_PUBLIC_APP_URL` lacks `https://` or is `localhost`).
- **Verification Test:** Unit test confirms `buildEquipmentUrl` rejects `javascript:` / non-HTTP(S) schemes.

---

### `SEC-017` — Backslash / Encoded Open-Redirect Edge Cases in `auth-redirect.ts`
- **Severity:** **Low**
- **OWASP / CWE:** A01:2021 · CWE-601 (URL Redirection to Untrusted Site)
- **Affected File(s):** `src/lib/auth-redirect.ts:20-53`
- **Root Cause:** `trimmed.startsWith("/") && !trimmed.startsWith("//")` blocks protocol-relative `//evil.com`, but browsers normalize backslashes like `/\evil.com` or whitespace/control chars in some contexts.
- **Impact:** Low risk today because Next.js/modern URL parsing usually handles it, but strict normalization prevents bypasses.
- **Recommended Fix:** Reject any candidate containing `\`, ASCII control chars (`\x00-\x1f`), or failing `new URL(candidate, "http://internal.local").origin === "http://internal.local"`.
- **Verification Test:** Unit tests assert `/\evil.com`, `/%5cevil.com`, `/\t/evil.com`, `javascript:alert(1)` all resolve to `"/dashboard"`.

---

### `SEC-018` — Audit Log CSV Exports Raw JSON `metadata`
- **Severity:** **Low**
- **OWASP / CWE:** Data Minimization / Privacy
- **Affected File(s):** `src/server/services/report.service.ts` (`generateAuditLogsCsv`)
- **Root Cause:** Serializes raw `JSON.stringify(item.metadata)` into exported CSV cells (protected against formula injection, but un-allowlisted).
- **Impact:** If future audit events attach PII or verbose objects to `metadata`, CSV exports would expose them verbatim and bloat file size.
- **Recommended Fix:** Cap/truncate serialized metadata length and maintain an explicit metadata key allowlist for exported fields.
- **Verification Test:** Unit test confirms oversized or non-allowlisted sensitive keys (e.g., `password`, `token`, `clerkId`) are stripped/redacted before export.

---

## 4. `npm audit` Complete Vulnerability Table (Snapshot: 2026-12-15)

Totals across **593 packages** (`185` prod, `370` dev, `112` optional): **10 vulnerabilities — 2 Critical, 6 High, 2 Moderate, 0 Low**.

| Package | Direct / Transitive | Scope | Severity | Advisory / CWE | CVSS | Fix Available |
|---|---|---|---|---|---|---|
| `vitest` (`3.2.7`) | Direct | Dev | **Critical** | `GHSA-82fw-gwwq-j7x9` (CWE-22) + via `tinypool`, `@vitest/mocker` | 5.9 (direct) | `vitest@5.1.2` (major) |
| `tinypool` (`<=2.1.1`) | Transitive (`vitest`) | Dev | **Critical** | `GHSA-5gmw-xhrv-c9v3` (CWE-1321), `GHSA-85c8-ppgw-ccpr` (CWE-94/1321) | N/A | `vitest@5.1.2` (major) |
| `@vitest/mocker` (`<=4.1.11`) | Transitive (`vitest`) | Dev | Moderate | `GHSA-82fw-gwwq-j7x9` (CWE-22), `GHSA-qxg6-89mg-rqv8` (CWE-94/116/306) | 5.9 / 4.7 | `vitest@5.1.2` (major) |
| `zod` (`3.25.76`) | Direct | **Prod** | **High** | `GHSA-mrhx-c7xc-m3w5` (CWE-770) | **7.5** | `zod@4.6.7` (major) |
| `postcss` (`<=8.5.22`) | Transitive (`next`) | Build/Prod tree | **High** | `GHSA-r28c-9q8g-f849` (CWE-22), `GHSA-6g55-p6wh-862q` (CWE-22/200), `GHSA-qx2v-qp2m-jg93` (CWE-79), `GHSA-fxqj-rqcc-2cmp` (CWE-22/200) | 7.5 / 7.5 / 6.1 / N/A | `next@16.5.1` (major) |
| `next` (`15.5.29`) | Direct | **Prod** | Moderate | via bundled `postcss` | — | `next@16.5.1` (major) |
| `prisma` (`6.19.3`) | Direct | Dev/CLI | **High** | via `@prisma/config` | — | `prisma@7.10.1` (major) |
| `@prisma/config` | Transitive (`prisma`) | Dev/CLI | **High** | via `deepmerge-ts`, `effect` | — | `prisma@7.10.1` (major) |
| `deepmerge-ts` (`<8.0.0`) | Transitive (`prisma`) | Dev/CLI | **High** | `GHSA-ggr8-5vv4-36mx` (CWE-674) | N/A | `prisma@7.10.1` (major) |
| `effect` (`<=3.22.0`) | Transitive (`prisma`) | Dev/CLI | **High** | `GHSA-7589-6fvf-x4pw` (CWE-1333) | N/A | `prisma@7.10.1` (major) |

---

## 5. STRIDE Threat Model Summary

| STRIDE | Key Threat in LabLedger | Existing Mitigation | Gap / Finding ID |
|---|---|---|---|
| **S**poofing | Stolen/shared demo Admin credentials; forged post-auth redirect | Clerk Core 3 JWT/cookies, `auth-redirect.ts` | `SEC-001`, `SEC-017` |
| **T**ampering | Concurrent double-approval (`BR-03`), altering `AuditLog`, CSRF state change | App-level `AuditLog` append-only, Zod validation, SameSite cookies | `SEC-008`, `SEC-014`, `SEC-015` |
| **R**epudiation | Disputing who issued/returned equipment or modified roles | Mandatory transactional `AuditLog` (`BR-09`) | `SEC-012`, `SEC-015` |
| **I**nformation Disclosure | Exposing `clerkId`, student loan history cross-user, missing headers, verbose errors | RBAC query scoping, safe `handleApiError`, `no-store` headers | `SEC-006`, `SEC-009`, `SEC-018` |
| **D**enial of Service | Unbounded CSV exports, `zod` memory exhaustion, missing rate limiting | Pagination on list endpoints | `SEC-003`, `SEC-007`, `SEC-010`, `SEC-011` |
| **E**levation of Privilege | Demo Admin reset on prod, QR API RBAC mismatch, admin self-lockout/bootstrap race | `requireRole()`, `BR-10`, `INITIAL_ADMIN_EMAIL` check | `SEC-001`, `SEC-008`, `SEC-013` |
