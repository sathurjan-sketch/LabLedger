# LabLedger — Comprehensive Project Audit (`PROJECT_AUDIT.md`)

> **Audit Date:** 2026-12-15  
> **Repository Commit:** `main @ 69a4726`  
> **Audit Mode:** Strictly read-only — zero source code, database schema, test, configuration, or `.env*` modifications made.  
> **Companion Documents:** [SECURITY_AUDIT.md](SECURITY_AUDIT.md) · [PERFORMANCE_AUDIT.md](PERFORMANCE_AUDIT.md) · [ARCHITECTURE_DESIGN.md](ARCHITECTURE_DESIGN.md) · [DATABASE_DESIGN.md](DATABASE_DESIGN.md) · [IMPLEMENTATION_ROADMAP.md](IMPLEMENTATION_ROADMAP.md)

---

## 1. Executive Summary

LabLedger is a well-structured, functionally complete Next.js 15 App Router full-stack web application for university engineering laboratory equipment tracking, QR code lookup, 7-day borrowing workflows, damage/maintenance tracking, CSV exports, and immutable audit logging.

**Strengths Verified Directly in Code:**
- Clear layered separation: `src/app/` (App Router pages & 27 API route handlers) → `src/server/services/` (10 domain service modules) → `src/lib/` (shared auth, validation, CSV, QR, error, and DB helpers) → `prisma/` (PostgreSQL schema, 5 sequential migrations, seed & promote-admin scripts).
- Consistent server-side RBAC (`requireUser()` / `requireRole()`) enforced across protected pages and API handlers, backed by static guard tests in `tests/integration/security-rbac.test.ts`.
- Strong baseline injection hygiene: zero `dangerouslySetInnerHTML`, `eval`, `new Function`, `$queryRawUnsafe`, or `$executeRawUnsafe` usages in `src/`; parameterized Prisma tagged `$queryRaw` queries; RFC 4180 + formula-injection neutralization in `src/lib/csv.ts`; safe `error.stack`-free error boundaries (`src/app/global-error.tsx`, `src/app/(dashboard)/error.tsx`).
- Clean Core 3 Clerk integration (`@clerk/nextjs ^7.15.0`) scoped out of `/` marketing page for fast landing load, keyboard-accessible `AccountMenu`, and collapsible desktop sidebar (`w-60 ↔ w-16`).
- Zero `any` usage observed in `src/`; strict mode enabled in `tsconfig.json`.

**Top Systemic Gaps Requiring Remediation (Before Enterprise Production Rollout):**
1. **Un-gated Demo Mode & Hardcoded Credentials:** Plaintext demo passwords ship in `src/components/features/auth/DemoCredentialsPanel.tsx` and `src/server/services/demo-seed-core.ts`, and `POST /api/demo/reset` has no `ENABLE_DEMO_MODE === "true"` environment gate (`SEC-001`, Critical).
2. **Dependency Vulnerabilities:** `npm audit` reports **10 vulnerabilities (2 critical, 6 high, 2 moderate)** — including `zod <4.6.6` (High, CWE-770), `postcss` via `next` (High, CWE-22), `prisma` CLI transitive deps (High), and `vitest`/`tinypool` (Critical, dev-only) (`SEC-002`–`SEC-005`).
3. **Missing HTTP Security Headers & Rate Limiting:** No CSP, `X-Frame-Options`, `X-Content-Type-Options`, `Referrer-Policy`, `Permissions-Policy`, or HSTS headers in `next.config.ts`/`src/middleware.ts`, and zero rate limiting on API endpoints (`SEC-006`, `SEC-007`).
4. **Concurrency & DB Constraint Gaps:** Default `READ COMMITTED` transactions without PostgreSQL partial unique indexes or row locking leave `BR-03` (single active loan per item), `BR-05` (no duplicate active student request), and case-insensitive uniqueness vulnerable to TOCTOU races (`SEC-008`, `DB-001`–`DB-003`).
5. **Broken `tsc --noEmit` in `tests/` & Zero CI/CD Pipeline:** 8 TypeScript errors exist in `tests/`, there is no `"typecheck"` script in `package.json`, no `.github/workflows/` directory, and no automated Dependabot/SAST/audit gates.
6. **Observability, Export Scalability & Backup/DR Gaps:** `handleApiError()` swallows unexpected exceptions without server-side structured logging or request correlation IDs; CSV exports load unbounded full-relation rows into RAM; backup/PITR restore drills are undocumented.

---

## 2. Phase 1 — Installed Skill Discovery & Selection

### 2.1 Discovery Method & Path Notes
- Inspected the full local skills directory at `C:\Users\renuj\.gemini\config\skills\` (**37 installed skills**) and `C:\Users\renuj\.agents\skills\` (**1 installed skill**: `find-skills`).
- No standalone `agentic-awesome-skills` folder exists locally on disk, though installed skill docs (e.g., `typescript-expert`, `lint-and-validate`) reference the upstream `sickn33/agentic-awesome-skills` catalog.

### 2.2 Complete Installed Catalog (37 + 1 Skills)
| Category | Installed Skill Names (Exact) |
|---|---|
| Security & Auth | `api-security-best-practices`, `auth-implementation-patterns`, `backend-security-coder`, `cc-skill-security-review`, `dependency-management-deps-audit`, `django-access-review`, `frontend-security-coder`, `pci-compliance`, `sast-configuration`, `secrets-management`, `security-requirement-extraction`, `threat-modeling-expert` |
| Framework & Language | `javascript-pro`, `nextjs-app-router-patterns`, `nextjs-best-practices`, `nodejs-best-practices`, `react-best-practices`, `react-patterns`, `typescript-expert` |
| Quality, Review & Testing | `browser-automation`, `code-review-checklist`, `concise-planning`, `lint-and-validate`, `systematic-debugging`, `test-driven-development` |
| UI / Frontend / Accessibility | `accessibility-compliance-accessibility-audit`, `build-ui`, `form-cro`, `frontend-api-integration-patterns`, `frontend-design`, `frontend-developer`, `seo-audit`, `shadcn`, `tailwind-patterns`, `ui-a11y`, `ui-states` |
| Git & Discovery | `git-pushing`, `find-skills` |

### 2.3 Skills Actually Read (`SKILL.md`) and Applied (20 Skills)
1. `api-security-best-practices` — REST validation, rate limiting, error shaping, HTTP method hygiene.
2. `auth-implementation-patterns` — Clerk session boundary, RBAC hierarchy, redirect safety, `isActive` checks.
3. `backend-security-coder` — server-side input validation, injection, race-condition defense.
4. `cc-skill-security-review` — holistic code security review checklist (no checklist guarantees security).
5. `code-review-checklist` — maintainability, error handling, SOLID/DRY review criteria.
6. `threat-modeling-expert` — STRIDE threat decomposition & trust boundary mapping.
7. `dependency-management-deps-audit` — `npm audit` triage, SemVer major vs transitive risk analysis.
8. `secrets-management` — secret handling, env hygiene, hardcoded credential detection.
9. `frontend-security-coder` — CSP, XSS prevention, client data exposure, safe redirects.
10. `nextjs-app-router-patterns` — RSC boundaries, streaming `Suspense`, route handlers, middleware.
11. `nextjs-best-practices` — Next.js 15 App Router data-fetching and caching conventions.
12. `react-best-practices` — client bundle size, lazy loading, hydration safety, rendering performance.
13. `nodejs-best-practices` — async error handling, streaming I/O, graceful degradation.
14. `typescript-expert` — strict mode typing, elimination of unsafe casts, test-file typecheck coverage.
15. `security-requirement-extraction` — mapping business rules (`BR-01`–`BR-10`) to verifiable security controls.
16. `sast-configuration` — static analysis gaps, CI gating recommendations.
17. `test-driven-development` — regression test design for concurrency, RBAC, and validation fixes.
18. `accessibility-compliance-accessibility-audit` — WCAG focus/keyboard/semantic labeling observations.
19. `frontend-api-integration-patterns` — typed `apiFetch` client wrapper, error normalization, retry/abort patterns.
20. `lint-and-validate` — distinguishing passing lint/build checks from failing/unrun `tsc --noEmit` checks.

### 2.4 Excluded & Missing Skill Categories
- **Excluded (stack-irrelevant):** `django-access-review` (Django/DRF), `pci-compliance` (no payment processing).
- **Not installed locally (honest gap — no fabricated names):**
  - No dedicated **C4 / enterprise system-design diagram** skill (applied standard C4 Model principles directly).
  - No dedicated **PostgreSQL / Prisma query-plan & index tuning** skill (applied relational DB engineering principles directly).
  - No dedicated **DevOps / Vercel / CI-CD / backup-DR** skill (applied standard GitHub Actions & Neon Postgres operational practices directly).

---

## 3. Technology Stack Inventory (Exact Versions)

Source: [package.json](package.json) and `npm outdated --json` (2026-12-15).

| Layer | Package | Declared | Installed | Latest (Registry) | Notes |
|---|---|---|---|---|---|
| Runtime / Framework | `next` | `^15.5.0` | `15.5.29` | `16.5.1` | Major upgrade available; evaluate Next 15.x patches & Next 16 migration separately |
| UI Library | `react` / `react-dom` | `^19.0.0` | `19.x` | — | App Router RSC + React 19 |
| Language | `typescript` | `^5.8.3` | `5.9.3` | `7.0.2` | `"strict": true`; `"noUncheckedIndexedAccess"` not yet enabled |
| Auth | `@clerk/nextjs` | `^7.15.0` | `7.15.x` | — | Clerk Core 3 |
| ORM / DB Client | `@prisma/client` | `^6.19.0` | `6.19.3` | `7.10.1` | PostgreSQL (Neon) |
| Prisma CLI (dev) | `prisma` | `^6.19.0` | `6.19.3` | `8.0.0-rc.43` | Audit flags transitive `@prisma/config` deps (fixed in `7.10.1`) |
| Validation | `zod` | `^3.24.4` | `3.25.76` | `4.6.7` | **High CVE** `GHSA-mrhx-c7xc-m3w5` (`<4.6.6`) |
| Forms | `react-hook-form` | `^7.56.4` | `7.56.x` | — | Paired with `@hookform/resolvers` |
| Form Resolver | `@hookform/resolvers` | `^3.10.0` | `3.10.0` | `7.0.20` | Check compatibility when upgrading `zod` to v4 |
| Styling | `tailwindcss` | `^3.4.17` | `3.4.19` | `4.3.5` | Paired with `postcss ^8.5.3`, `autoprefixer ^10.4.21` |
| Icons | `lucide-react` | `^0.511.0` | `0.511.0` | `1.92.0` | `optimizePackageImports: ["lucide-react"]` enabled |
| QR Codes | `qrcode` | `^1.5.4` | `1.5.x` | — | On-demand PNG data URL + SVG generation |
| Unit / Integration | `vitest` | `^3.2.0` | `3.2.7` | `5.1.2` | **Critical CVEs** via `tinypool` (dev-only) |
| E2E | `@playwright/test` | `^1.52.0` | `1.52.x` | — | Chromium; 5 spec files, 12 tests |
| Linting | `eslint` / `eslint-config-next` | `^9.26.0` / `^15.5.0` | `9.39.5` / `15.5.29` | `10.17.0` / `16.5.1` | `next lint` script (deprecated in Next 16) |
| Types | `@types/node` | `^22.0.0` | `22.20.8` | `26.6.12` | Matches Node 22 target |
| Types | `@types/react` | `^19.0.0` | `19.3.3` | `19.3.4` | Minor patch available |
| Hosting / DB | Vercel + Neon PostgreSQL | — | — | — | No `vercel.json` or `.github/` present |

---

## 4. Repository Structure & Module Inventory

- **`src/`:** 111 files
  - **Public / Auth pages:** `src/app/(marketing)/page.tsx`, `src/app/(auth)/sign-in/[[...sign-in]]/page.tsx`, `src/app/(auth)/sign-up/[[...sign-up]]/page.tsx`
  - **Protected Dashboard pages:** `src/app/(dashboard)/dashboard/page.tsx`, `equipment/page.tsx`, `equipment/[id]/page.tsx`, `equipment/[id]/print/page.tsx`, `borrowings/page.tsx`, `maintenance/page.tsx`, `profile/page.tsx`, `admin/users/page.tsx`, `admin/taxonomy/page.tsx`, `admin/audit-logs/page.tsx`
  - **Metadata Icons & Error Boundaries:** `src/app/icon.svg`, `src/app/apple-icon.tsx`, `src/app/not-found.tsx`, `src/app/global-error.tsx`, `src/app/(dashboard)/error.tsx`, `src/app/(dashboard)/loading.tsx`
  - **API Routes:** **27 `route.ts` files** (see full matrix in Section 5)
  - **Domain Services (`src/server/services/`):** 10 modules (`audit`, `borrowing`, `dashboard`, `demo-reset`, `demo-seed-core`, `equipment`, `maintenance`, `report`, `taxonomy`, `user`)
  - **Shared Lib (`src/lib/`):** `api-response.ts`, `auth.ts`, `auth-redirect.ts`, `csv.ts`, `db.ts`, `demo-guards.ts`, `errors.ts`, `qr.ts`, `utils.ts`, and 5 Zod validation schemas in `src/lib/validations/`
- **`prisma/`:** 9 files (`schema.prisma`, `seed.ts`, `promote-admin.ts`, and 5 migrations from `20261212000000_init_user_audit` to `20261212130000_add_damage_reports`)
- **`tests/`:** 35 files (unit, integration, and 5 Playwright E2E specs)
- **Root config gaps:** `.github/` absent (`False`), `vercel.json` absent (`False`), `RULES.md` absent (referenced by `TASKS.md`). Note: `.env.local` exists locally (untracked, ignored by `.gitignore`) and was **not read**.

---

## 5. Complete API Endpoint Matrix (27 Route Handlers)

| Route | Methods | Auth / Min Role | Notes / Issues |
|---|---|---|---|
| `/api/health` | `GET` | Public | Static `{ data: { status: "ok" } }`; no optional DB readiness check |
| `/api/dashboard` | `GET` | `requireUser()` | Role-scoped (`STUDENT` vs `STAFF`) summary |
| `/api/users/me` | `GET`, `PATCH` | `requireUser()` | Returns raw `User` including `clerkId` (`SEC-009`) |
| `/api/users` | `GET` | `requireRole("ADMIN")` | Unbounded `findMany()`, exposes `clerkId` (`SEC-009`, `PERF-006`) |
| `/api/users/[id]` | `PATCH` | `requireRole("ADMIN")` | `BR-10` enforced; exposes `clerkId`, no `[id]` Zod check |
| `/api/categories` | `GET`, `POST` | `USER` / `ADMIN` | Case-insensitive race without functional unique index |
| `/api/categories/[id]` | `PATCH`, `DELETE` | `ADMIN` | `BR-08` delete guard; no `[id]` validation |
| `/api/locations` | `GET`, `POST` | `USER` / `ADMIN` | Case-insensitive race without functional unique index |
| `/api/locations/[id]` | `PATCH`, `DELETE` | `ADMIN` | `BR-08` delete guard; no `[id]` validation |
| `/api/equipment` | `GET`, `POST` | `USER` / `LAB_ASSISTANT` | Leading-wildcard `ILIKE` search; case-insensitive race |
| `/api/equipment/[id]` | `GET`, `PATCH`, `DELETE` | `USER` / `LAB_ASSISTANT` / `ADMIN` | Check `DELETE` vs `archive` + `BR-08` guards |
| `/api/equipment/[id]/archive` | `PATCH`, `POST` | `LAB_ASSISTANT` | Dual `PATCH`+`POST` export (`QUAL-004`) |
| `/api/equipment/[id]/qr` | `GET` | `requireUser()` | Role alignment vs `PROJECT.md` F-04; returns PNG+SVG always (`SEC-013`, `PERF-003`) |
| `/api/borrowings` | `GET`, `POST` | `requireUser()` | Student scoped to own records; TOCTOU on `BR-05` (`SEC-008`) |
| `/api/borrowings/[id]/approve` | `PATCH`, `POST` | `LAB_ASSISTANT` | Dual method; TOCTOU on `BR-03` (`SEC-008`) |
| `/api/borrowings/[id]/reject` | `PATCH`, `POST` | `LAB_ASSISTANT` | Dual method |
| `/api/borrowings/[id]/issue` | `PATCH`, `POST` | `LAB_ASSISTANT` | Dual method |
| `/api/borrowings/[id]/return` | `PATCH`, `POST` | `LAB_ASSISTANT` | Dual method; triggers damaged-return workflow |
| `/api/borrowings/[id]/cancel` | `PATCH`, `POST` | `requireUser()` | Dual method; owner-scoped |
| `/api/damage-reports` | `GET`, `POST` | `requireUser()` | Student scoped to own reports |
| `/api/damage-reports/[id]/verify` | `PATCH`, `POST` | `LAB_ASSISTANT` | Dual method |
| `/api/damage-reports/[id]/resolve` | `PATCH`, `POST` | `LAB_ASSISTANT` | Dual method; TOCTOU with concurrent `createDamageReport` (`SEC-008`) |
| `/api/audit-logs` | `GET` | `ADMIN` | Paginated read-only; no `[actorId]` format validation |
| `/api/reports/inventory` | `GET` | `LAB_ASSISTANT` | Unbounded CSV in memory; `categoryId`/`locationId` unvalidated (`SEC-010`, `PERF-001`) |
| `/api/reports/borrowings` | `GET` | `LAB_ASSISTANT` | Unbounded CSV in memory; includes full `User` rows (`SEC-010`, `PERF-001`) |
| `/api/reports/audit-logs` | `GET` | `ADMIN` | Unbounded CSV in memory; exports raw JSON `metadata` (`SEC-010`, `PERF-001`) |
| `/api/demo/reset` | `POST` | `ADMIN` | **Un-gated by `ENABLE_DEMO_MODE`** (`SEC-001`) |

---

## 6. Code Quality, TypeScript, Architecture & Maintainability Findings

| ID | Severity | Affected File(s) | Root Cause | Impact | Recommended Fix | Verification Test |
|---|---|---|---|---|---|---|
| `QUAL-001` | **High** | `tests/integration/{borrowings.route,core-flows,equipment.route}.test.ts`, `tests/unit/{audit.service,user-sync}.test.ts` | No `"typecheck"` script in `package.json`; `next build` ignores `tests/`; no CI workflow | **8 TypeScript errors** break `npx --no-install tsc --noEmit` (exit 1) | Fix mock types in the 5 test files, add `"typecheck": "tsc --noEmit"` to `package.json`, enforce in CI | `npm run typecheck` exits `0` |
| `QUAL-002` | **Medium** | `src/server/services/dashboard.service.ts` (1,147 lines), `demo-seed-core.ts` (1,007 lines), `TaxonomyManager.tsx` (959 lines), `BorrowingManager.tsx` (947 lines), `EquipmentCatalog.tsx` (915 lines), `MaintenanceManager.tsx` (838 lines), `EquipmentForm.tsx` (629 lines) | Incremental feature additions accumulated view logic, filter state, modals, fetch boilerplate, and query assembly in single files | Higher defect rate, harder code review, slower mental onboarding, larger client re-render surface | Split large services by concern (summary vs breakdown vs activity) and split client managers into FilterBar / Table / RowActions / Dialog subcomponents | Existing 230 unit/integration + 12 E2E tests pass with zero regression; target <400 LOC per file |
| `QUAL-003` | **Medium** | `src/lib/validations/*.schema.ts`, `src/server/services/{equipment,taxonomy,user}.service.ts`, `src/app/(auth)/{sign-in,sign-up}/[[...sign-*]]/page.tsx`, `src/app/api/**` | Duplicated `optionalTrimmedString`, `getPrismaErrorCode`, `getRequestOrigin`, boolean query param parsing, `request.json()` try/catch boilerplate (~12 routes), and client `fetch` error handling | Behavioral drift across endpoints (e.g., inconsistent invalid-JSON handling, inconsistent ID validation) | Extract shared `src/lib/validations/common.ts`, `src/lib/prisma-errors.ts`, `src/lib/request.ts` (`parseJsonBody`, `parseBooleanParam`, `getRequestOrigin`), and `src/lib/api-client.ts` (`apiFetch`) | Unit tests for each extracted helper + full integration suite |
| `QUAL-004` | **Medium** | 8 action routes (`borrowings/[id]/*`, `damage-reports/[id]/*`, `equipment/[id]/archive`) | Exporting both `export const PATCH` and `export const POST` for identical state transitions | Ambiguous REST contract, complicates OpenAPI docs, caching semantics, and CSRF/method auditing | Standardize on `PATCH` for state transitions (or `POST` for RPC actions), emit `Deprecation` header on legacy alias during transition window, then remove alias | Integration tests assert canonical method `200` and document deprecation |
| `QUAL-005` | **Medium** | `src/lib/api-response.ts:130-139`, `src/lib/auth.ts`, `src/app/(dashboard)/layout.tsx` | Unknown errors return safe JSON but log **nothing**; `getSidebarCounts` silently catches DB errors | Production outages/500s are invisible with no correlation ID or stack trace in logs | Add structured JSON logger (`src/lib/logger.ts`) with `requestId`/`crypto.randomUUID()`, log error metadata server-side only, optionally wire Sentry/OTel | Unit test verifies `handleApiError` logs structured payload with `requestId` and omits stack from HTTP response |
| `QUAL-006` | **Medium** | `src/app/(dashboard)/dashboard/page.tsx:21-28`, dashboard date cells | Locale/timezone formatting of `Date` (`toLocaleDateString` without fixed `timeZone`) between UTC SSR and browser timezone | Observed `Minified React error #418` hydration warning in interactive Playwright checks | Pass explicit `timeZone` (or deterministic UTC ISO/format helper) or format relative times client-side inside mounted hook | Playwright console-error check asserts zero hydration warnings (`#418`, `#425`) |
| `QUAL-007` | **Low** | `RULES.md` (missing), `ARCHITECTURE.md` | Documentation drift: `RULES.md` referenced in `TASKS.md` does not exist; `ARCHITECTURE.md` still lists `/equipment/new/page.tsx`, `qr.service.ts`, and omits `/api/demo/reset`, `/api/reports/audit-logs`, `ClerkBridge`, `ClerkRuntime`, `AccountMenu` | Confuses contributors and coding agents relying on `ARCHITECTURE.md` as source of truth | Either restore `RULES.md` or update references; sync `ARCHITECTURE.md` with current layout and link to [ARCHITECTURE_DESIGN.md](ARCHITECTURE_DESIGN.md) | Doc link check passes; new-dev walkthrough matches actual tree |
| `QUAL-008` | **Low** | `src/server/services/{dashboard,report,audit}.service.ts` | Double casts (`db as unknown as ...Client`) used for injectable DB dependencies | Reduces compile-time safety when Prisma schema changes | Define minimal structural interfaces matching Prisma's generated delegate signatures cleanly or use `Pick<PrismaClient, ...>` | `npm run typecheck` with zero `as unknown as` casts in services |
| `QUAL-009` | **Low** | `tsconfig.json` | Missing `noUncheckedIndexedAccess: true` | Possible subtle `undefined` access on array/map indexing | Enable incrementally once `QUAL-001` is resolved | `npm run typecheck` passes cleanly |

### Exact Pre-Existing `tsc --noEmit` Errors (`QUAL-001`)
1. `tests/integration/borrowings.route.test.ts(104,9)` & `(113,9)`
2. `tests/integration/core-flows.test.ts(97,9)`
3. `tests/integration/equipment.route.test.ts(100,7)` & `(108,7)`
4. `tests/unit/audit.service.test.ts(135,12)` & `(136,12)` (`unknown`)
5. `tests/unit/user-sync.test.ts(153,19)` (mock cast mismatch)

*(Exact details captured during read-only `npx --no-install tsc --noEmit` run; files intentionally untouched pending approval.)*

---

## 7. DevOps, CI/CD, Testing & Backup/DR Gaps

| Area | Current State | Gap / Risk | Target State |
|---|---|---|---|
| **CI Pipeline** | No `.github/workflows/` | Broken `tsc --noEmit`, regressions, and vulnerable deps can reach `main` and Vercel prod | GitHub Actions workflow on PR & push: `lint`, `typecheck`, `test`, `build`, Playwright smoke, `npm audit --omit=dev --audit-level=high` |
| **Deployment Config** | No `vercel.json`; auto-deploy via Vercel Git integration | Security headers, function timeouts, and cron/region pinning aren't versioned in repo | Versioned headers in `next.config.ts` (and region/duration in `vercel.json` if needed) |
| **Dependency Automation** | Manual updates only | 10 CVEs accumulated (`zod`, `postcss`/`next`, `prisma`, `vitest`) | `.github/dependabot.yml` (weekly npm & Actions updates) + monthly review |
| **SAST / Secret Scanning** | None | Hardcoded demo credentials reached `main` | GitHub Secret Scanning / Gitleaks + CodeQL or Semgrep rules in CI |
| **Testing Gaps** | 30 Vitest files (230 tests) + 5 Playwright specs (12 tests) | No real-PostgreSQL integration tests (mocks hide race conditions & index/constraint behavior), no concurrency tests for `BR-03`/`BR-05`, no `next lint`/axe a11y automation, no load test | Add containerized Postgres integration suite (GitHub Actions service container) for transactions, partial unique indexes, and concurrent approvals + `@axe-core/playwright` check |
| **Backup & DR** | Undocumented | Accidental destructive SQL or bad migration lacks tested recovery procedure | Document Neon PITR retention window, automated weekly logical `pg_dump` offsite artifact, RPO/RTO targets, and quarterly restore drill |
| **Runtime Env Validation** | Lazy `process.env.*` reads | Misconfigured prod `NEXT_PUBLIC_APP_URL` silently breaks QR URLs (`http://localhost:3000`) | Zod-validated `src/lib/env.ts` fail-fast on server boot |

---

## 8. Audit Limitations (What Was Not Executed)

To keep findings strictly evidence-based:
- **Live PostgreSQL `EXPLAIN ANALYZE`** was not run (no DB query executed during read-only audit; query-plan proposals are derived from Prisma queries + `schema.prisma` indexes).
- **Live production HTTP header scan** against `https://lab-ledger-jet.vercel.app` was not run (header gap verified from `next.config.ts` and `src/middleware.ts`).
- **Load / stress testing** (e.g., k6 at 100–500 concurrent users) was not run.
- **Manual screen-reader audit** (NVDA/VoiceOver) was not run; accessibility observations are code-level and Lighthouse-level only.
- **`.env.local` contents** were intentionally never read or inspected to preserve secret confidentiality.
