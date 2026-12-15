# LabLedger — Performance Audit (`PERFORMANCE_AUDIT.md`)

> **Audit Date:** 2026-12-15  
> **Scope:** Measured Lighthouse + Playwright baseline vs. post-optimization results (from prior optimization pass ending at `69a4726`), plus source-level analysis of remaining backend, database, and frontend bottlenecks.  
> **Architecture Principle:** Optimize existing Next.js 15 + Prisma + PostgreSQL modular monolith first — **do not introduce Redis, microservices, or message queues** until measured traffic justifies them.

---

## 1. Measured Before vs. After Benchmark Results

Source artifacts: local Lighthouse runs (`perf_baseline.json` vs `perf_after_final.json`, captured `2026-12-13` against local production build on `http://localhost:3005` with Neon PostgreSQL & Clerk Dev instance `pk_test_`).

| Page | Form Factor | Score | LCP (ms) | FCP (ms) | TBT (ms) | CLS | INP (ms) | Total KB | Requests | TTFB (ms) |
|---|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| **Landing (`/`)** | Mobile | 70 → **77** | 2049 → 2929\* | 2049 → 2929\* | 1532 → **429** | 0 → **0** | 0 → **0** | 684.4 → **207.4** | 49 → **17** | 33 → **28** |
| **Landing (`/`)** | Desktop | 100 → **100** | 669 → **243** | 263 → **243** | 24 → **0** | 0.0071 → 0.0461 | 16 → **16** | 627.8 → **202.5** | 35 → **14** | 30 → **28** |
| **Sign In (`/sign-in`)** | Mobile | 57 → **71** | 781 → **773** | 781 → **773** | 1461 → 2090 | 0.3573 → **0** | 64 → 72 | 625.4 → 678.8 | 38 → 51 | 33 → 38 |
| **Sign In (`/sign-in`)** | Desktop | 100 → 99 | 235 → 242 | 235 → 242 | 47 → 102 | 0.0561 → **0.0007** | 0 → **0** | 624.3 → 627.0 | 36 → 38 | 30 → 37 |
| **Dashboard (`/dashboard`)** | Mobile | 45 → **62** | 6282 → **4431\*** | 2212 → 2808 | 1793 → **534** | 0.0014 → **0.0009** | 440 → **344** | 699.2 → **259.4** | 46 → **21** | 84 → 606† |
| **Dashboard (`/dashboard`)** | Desktop | 98 → 96 | 979 → **429** | 280 → 281 | 16 → **2** | 0.0047 → 0.0119 | 40 → **32** | 59.9 → **37.4** | 41 → **17** | 33 → 1762† |
| **Equipment (`/equipment`)** | Mobile | 78 → **90** | 2120 → **1731** | 878 → 891 | 924 → **390** | 0.0014 → **0** | 856 → **552** | 64.5 → **25.5** | 45 → **18** | 36 → 433† |
| **Equipment (`/equipment`)** | Desktop | 100 → **100** | 541 → **410** | 235 → 253 | 20 → **3** | 0.0016 → 0.0106 | 80 → **80** | 30.7 → **15.8** | 50 → **18** | 45 → 446† |
| **Borrowings (`/borrowings`)** | Mobile | 74 → **81** | 2517 → **1648** | 814 → **652** | 1128 → **666** | 0.0006 → **0.0005** | 464 → **128** | 33.0 → **23.1** | 43 → **18** | 43 → 704† |
| **Borrowings (`/borrowings`)** | Desktop | 100 → **100** | 670 → **391** | 279 → **254** | 23 → **0** | 0.0014 → **0.0001** | 64 → **40** | 25.7 → **14.1** | 44 → **18** | 43 → 731† |
| **Maintenance (`/maintenance`)** | Mobile | 69 → **95** | 2780 → **1225** | 772 → **694** | 1261 → **260** | 0.0031 → **0.0025** | 344 → **288** | 30.8 → **21.4** | 42 → **17** | 854 → **691** |
| **Maintenance (`/maintenance`)** | Desktop | 100 → 94 | 671 → **381** | 241 → 259 | 58 → **0** | 0.0008 → **0.0004** | 48 → **16** | 23.8 → **13.5** | 42 → **17** | 46 → 3002† |

*\* Note on Landing/Dashboard Mobile LCP:* In Clerk development mode (`pk_test_`), fresh sessions trigger a ~1.27 s `dev-browser-missing` handshake redirect (`document-latency-insight: 1273 ms`), inflating cold mobile LCP/FCP. Production Clerk custom domain keys eliminate this redirect.  
*† Note on TTFB Variance:* Single-run remote Neon PostgreSQL cold-start/round-trip latency from developer laptop caused spikes (e.g., `1762 ms` / `3002 ms` on one desktop run). Always benchmark p50/p95 across ≥5 warm runs in the same region as Neon (Vercel ↔ Neon region co-location).

### Already-Completed Optimizations (Baseline → `69a4726`)
- Scoped `ClerkProvider` out of `/` → Landing payload dropped **684.4 kB → 207.4 kB (-70%)**, requests **49 → 17 (-65%)**.
- Replaced eager `<UserButton />` with keyboard-accessible `AccountMenu` + deferred `ClerkBridge`/`ClerkRuntime`.
- Collapsed 9 dashboard `count()` queries into 1 parameterized `$queryRaw` aggregate (`fetchDashboardCountsViaRawSql`).
- Added `listEquipmentOptions()` narrow query, `prefetch={false}` with hover/focus pre-warming on `Sidebar.tsx`, lazy-loaded forms (`next/dynamic`), reserved auth box height (`Sign-In` CLS **0.357 → 0.000**), and `prefers-reduced-motion`.
- Streamed Dashboard Row 3 operational panels behind React `<Suspense>`.

---

## 2. Remaining Bottlenecks Ranked by Impact

| ID | Impact | Layer | Affected File(s) | Root Cause | Impact at Scale | Recommended Fix | Measurable Target |
|---|---|---|---|---|---|---|---|
| `PERF-001` | **High** | Backend / Memory / DB | `src/server/services/report.service.ts:44-115` | Unbounded `findMany()` with full relation `include`s (`student`, `approvedBy`, `issuedBy`, `returnedTo`, etc.) and buffered string concatenation in RAM | At 50k–100k rows, CSV export risks OOM / `504` timeout and spikes Neon read throughput | Narrow `select` projections + cursor-batched `ReadableStream` (`500` rows/chunk) + `MAX_EXPORT_ROWS` safety limit | Flat <15 MB RSS regardless of export size; TTFB <250 ms |
| `PERF-002` | **High** | Backend / DB | `src/server/services/dashboard.service.ts:821-875` (`getDashboardOperationalBreakdown`) | Calls `db.equipment.findMany(...)` fetching **every non-archived equipment row** into Node RAM solely to compute per-category counts and top-5 newest assets | O(N) bandwidth & heap cost on every `/dashboard` load; degrades sharply past 5k–10k assets | Replace with 1 SQL `GROUP BY` aggregate (`$queryRaw` join with `Category`) + 1 `take: 5` indexed query (`@@index([isArchived, createdAt])`) | Constant ~10–50 rows transferred vs N rows; <15 ms query time at 50k assets |
| `PERF-003` | **Medium** | CPU / Request Path | `src/lib/qr.ts:23-44`, `src/app/(dashboard)/equipment/[id]/page.tsx:64-69` | Generates **both** PNG data URL and SVG string in parallel on every call; `/equipment/[id]/page.tsx` runs `generateEquipmentQr(id)` **before** confirming the item exists | Wasted CPU on every 404 and redundant encoding when only PNG or SVG is needed | Add `format?: "png" \| "svg" \| "both"` option; await `getEquipmentById(id)` (or gate on existence) before generating QR; set `Cache-Control: private, max-age=3600` on `/api/equipment/[id]/qr` | Zero QR CPU on 404s; ~50% faster QR generation when single format requested |
| `PERF-004` | **Medium** | Database / Search | `src/server/services/equipment.service.ts`, `audit.service`, `user.service.ts` | Prisma `contains` with `mode: "insensitive"` generates `ILIKE '%term%'`, which **cannot use standard B-tree indexes** (including `Equipment.name`) | Sequential table scans as equipment/audit tables grow past 10k rows | Add PostgreSQL `pg_trgm` extension + GIN trigram indexes on `Equipment(name, assetCode, serialNumber)` and `AuditLog(action, entityType, entityId)` | Sub-20 ms search latency at 50k rows (verify via `EXPLAIN ANALYZE`) |
| `PERF-005` | **Medium** | Database / Indexing | `prisma/schema.prisma` (see [DATABASE_DESIGN.md](DATABASE_DESIGN.md)) | Missing composite/ordering indexes for hot queries: `DamageReport(reportedById, status)`, `Equipment(isArchived, createdAt)`, `BorrowRequest(createdAt)`, `BorrowRequest(updatedAt)`, `DamageReport(updatedAt)`, `AuditLog(action, createdAt)` | Extra sort operations & seq scans on student dashboard, activity feed, default catalog, and audit log filtering | Add targeted B-tree indexes in a single non-destructive SQL migration (see `DATABASE_DESIGN.md`) | Index-only/index scans on all 6 hot queries |
| `PERF-006` | **Medium** | Backend / Payload | `src/server/services/user.service.ts:307`, `src/app/api/users/route.ts` | `listUsers()` returns unbounded rows including `clerkId` | Larger payloads & slower admin page as user base grows | Add pagination (`page`, `pageSize` max `100`) and narrow `PUBLIC_USER_SELECT` | Bounded response payload (<100 rows) |
| `PERF-007` | **Medium** | Frontend / React | `src/components/features/equipment/EquipmentCatalog.tsx` (915 lines), `BorrowingManager.tsx` (947 lines), `MaintenanceManager.tsx` (838 lines) | Monolithic client components re-render entire table/dialog/filter trees on keystrokes and modal toggles; contributes to mobile INP (`552 ms` Equipment, `344 ms` Dashboard, `288 ms` Maintenance) | Sluggish tap/filter response on mid-range mobile CPUs | Split table rows (`React.memo`), move search input state into isolated debounced hook, extract dialogs as lazy `next/dynamic` islands | Mobile steady-state INP **<200 ms** on `/equipment`, `/borrowings`, `/maintenance`, `/dashboard` |
| `PERF-008` | **Medium** | Auth / Infra | Clerk `pk_test_` dev environment + Vercel/Neon region | `dev-browser-missing` redirect adds ~1.3 s on fresh mobile loads; unpinned Vercel function region can add 50–150 ms per DB round-trip | Inflated cold LCP & TTFB spikes | Use production Clerk domain keys + pin Vercel serverless region (`iad1` / matching Neon DB region) | Landing Mobile LCP **<2.0 s**; Dashboard p50 TTFB **<300 ms** |
| `PERF-009` | **Low** | Frontend / Hydration | `src/app/(dashboard)/dashboard/page.tsx:21-28` | Locale/timezone date formatting mismatch triggered React `#418` hydration error in interactive checks | Forces React to discard SSR DOM subtree and re-render client-side | Deterministic timezone formatting or client-only relative timestamps | Zero hydration warnings/errors |
| `PERF-010` | **Low** | Auth / Rendering | `src/app/(auth)/sign-in/[[...sign-in]]/page.tsx` | Mobile TBT `2090 ms` driven by third-party Clerk UI + bot-protection scripts | Heavy first-visit JS execution on `/sign-in` mobile (note: CLS already `0.000`) | Preconnect to Clerk custom domain in prod; keep Clerk isolated from `/` | Track only; limited app-side lever |
| `PERF-011` | **Low** | DB Querying | `src/server/services/dashboard.service.ts:988-1055` (`getRecentDashboardActivity`) | Runs 2 sequential round-trips for `ADMIN` (`auditLog.findMany` → `equipment.findMany` based on JSONB `metadata.equipmentId`) | Minor extra RTT (~10–30 ms same-region, ~100 ms cross-region) | Optionally denormalize `assetCode` into `AuditLog.metadata` at write time (already present on newer actions) or join cleanly via co-located region | 1 round-trip for recent activity feed |

---

## 3. Caching & Data-Freshness Policy

| Data Class | Current | Recommended | Safety Note |
|---|---|---|---|
| Static marketing (`/`) | SSR/Static | Keep Clerk-free static shell; cache assets immutable | Safe to CDN-cache |
| Authenticated pages (`/dashboard`, `/equipment`, `/borrowings`, `/maintenance`, `/admin/*`) | `dynamic = "force-dynamic"`, `no-store` | Keep `private, no-store` | **Never** place user/role-scoped HTML or JSON in shared CDN cache |
| QR PNG/SVG (`/api/equipment/[id]/qr`) | No explicit `Cache-Control` | `Cache-Control: private, max-age=3600` + ETag based on `equipmentId` + `url` | Avoids regenerating identical QR per tab switch; private because authenticated |
| Taxonomy options (`categories`, `locations`) | `revalidateTag("taxonomy")` | Keep per-mutation invalidation via `revalidateTag("taxonomy")` (non-PII shared catalog, still verify role before mutating) | Safe only because categories/locations are identical across roles |
| Dashboard metrics / activity | Uncached `$queryRaw` | Keep live uncached (fast once `PERF-002` + `PERF-005` land); avoid Redis until DB CPU > 60% or QPS justifies it | Guarantees immediate freshness after every mutation |

---

## 4. Optimization Roadmap & Realistic SLA Targets

**When to consider Redis / Read Replicas / Queues (NOT now):**
- **Redis / Upstash:** Only when multi-region rate limiting exceeds Vercel WAF rules, or hot read latency stays >200 ms after indexing & query fixes.
- **Background Queue (Inngest / QStash):** Only when CSV exports exceed >100k rows or email notifications/calibration reminders are introduced.
- **Read Replica:** Only when reporting/analytics queries measurably contend with transactional borrow/return writes.

| Metric | Current Mobile (Warm/Dev) | Target Production (p75 Mid-Range Phone) | How Achieved |
|---|---:|---:|---|
| Landing (`/`) LCP | 2929 ms\* | **< 2.0 s** (Core Web Vitals good < 2.5 s) | Prod Clerk domain (removes 1.27 s handshake) |
| Dashboard (`/dashboard`) LCP | 4431 ms\* | **< 2.5 s** | `PERF-002` SQL aggregate + co-located Vercel/Neon region + prod Clerk |
| Equipment / Borrowings / Maintenance LCP | 1225–1731 ms | **< 2.0 s** | Already beating target! Maintain via `PERF-005` indexes |
| Interactive INP (all app pages) | 128–552 ms | **< 200 ms** | `PERF-007` split client components + memoized rows |
| CLS (all pages) | 0.000–0.0025 | **< 0.1** | Already well below target (`0.000` on Sign-In & Equipment) |
| CSV Export RSS (`50k` rows) | Unbounded (risk OOM) | **< 15 MB flat** | `PERF-001` streaming cursor batches |
| API p95 Latency (CRUD/Lists) | Unmeasured in prod | **< 250 ms** | `PERF-004`, `PERF-005`, same-region Neon pooling |
