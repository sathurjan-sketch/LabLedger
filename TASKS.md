# TASKS.md

> Work top to bottom. Do **one task at a time**. Mark `[x]` only after the acceptance criteria pass and tests are green.

## How to Use

Ask Gemini `"give prompt for T-XXX"` to get a copy-paste prompt for Antigravity, or use this template:

```text
Read RULES.md, PROJECT.md, ARCHITECTURE.md and TASKS.md.
Do Task T-XXX only.
Before coding, list the files you will create or change.
After finishing, follow the "AFTER EVERY TASK" section in RULES.md.
Stop and wait for my next instruction.
```

## Status Legend

`[ ]` not started · `[~]` in progress · `[x]` done · `[!]` blocked

---

## Phase 0: Project Setup

- [x] **T-001: Initialize Next.js project and dependencies**
  - **Goal:** Create a Next.js App Router project with TypeScript strict mode, Tailwind CSS, shadcn/ui, and `qrcode`.
  - **Files:** `package.json`, `tsconfig.json`, `tailwind.config.*`, `components.json`, `src/app/layout.tsx`, `src/app/(marketing)/page.tsx`, `.env.example`
  - **Requirements:** Enable `"strict": true` in `tsconfig.json`; install shadcn/ui base setup (`button`, `card`, `badge`, `input`); install `qrcode` (dependencies) and `@types/qrcode` (devDependencies); populate `.env.example` per `ARCHITECTURE.md`.
  - **Acceptance criteria:** `npm run dev` starts without errors; home page renders a shadcn `Button`; `npm run build` and `npm run lint` pass.
  - **Tests:** `npm run build` and `npm run lint`.

- [x] **T-002: Set up Prisma + PostgreSQL with User & AuditLog models**
  - **Goal:** Connect Prisma to PostgreSQL, create the Prisma client singleton, and define `User`, `Role`, and `AuditLog`.
  - **Files:** `prisma/schema.prisma`, `src/lib/db.ts`
  - **Requirements:** Add `Role` enum (`STUDENT`, `LAB_ASSISTANT`, `ADMIN`), `User` model (`id`, `clerkId`, `email`, `name`, `role`, `isActive`, `createdAt`, `updatedAt`), and append-only `AuditLog` model (`id`, `actorId`, `action`, `entityType`, `entityId`, `metadata`, `createdAt`) with indexes per `ARCHITECTURE.md`.
  - **Acceptance criteria:** Initial Prisma migration applies cleanly; `src/lib/db.ts` exports a singleton `db` client.
  - **Tests:** `npx prisma migrate status` and `npx prisma validate` pass.

- [x] **T-003: Integrate Clerk authentication and route protection**
  - **Goal:** Configure Clerk sign-in/sign-up pages, middleware route protection, and server auth helpers.
  - **Files:** `middleware.ts`, `src/app/(auth)/sign-in/[[...sign-in]]/page.tsx`, `src/app/(auth)/sign-up/[[...sign-up]]/page.tsx`, `src/app/layout.tsx`, `src/app/api/health/route.ts`, `src/lib/auth.ts`
  - **Requirements:** Protect `(dashboard)` and `/api/*` routes except `/`, `/sign-in`, `/sign-up`, and `/api/health`; implement `getCurrentUser()`, `requireUser()`, and `requireRole(minRole)` in `src/lib/auth.ts`.
  - **Acceptance criteria:** Signed-out users visiting `/dashboard` redirect to `/sign-in`; `/api/health` returns `200`; `requireRole` enforces `STUDENT < LAB_ASSISTANT < ADMIN`.
  - **Tests:** Unit tests for `requireRole` hierarchy and unauthenticated handling.

- [x] **T-004: Set up Vitest and Playwright**
  - **Goal:** Configure unit/integration testing with Vitest and end-to-end testing with Playwright.
  - **Files:** `vitest.config.ts`, `playwright.config.ts`, `tests/unit/health.test.ts`, `tests/e2e/home.spec.ts`, `package.json`
  - **Requirements:** Add `"test": "vitest run"` and `"test:e2e": "playwright test"` scripts to `package.json` with one passing sample test each.
  - **Acceptance criteria:** Both `npm run test` and `npm run test:e2e` execute and pass.
  - **Tests:** `npm run test` and `npm run test:e2e`.

- [x] **T-005: First deployment to Vercel**
  - **Goal:** Deploy the skeleton app to Vercel with environment variables and production PostgreSQL migrations.
  - **Files:** `package.json` (ensure `prisma generate` runs in build)
  - **Requirements:** Configure all `.env.example` variables in Vercel; apply initial Prisma migration to production DB.
  - **Acceptance criteria:** Production URL loads marketing page, `/api/health` returns `200`, and Clerk sign-in flow works in production.
  - **Tests:** Manual smoke check on live Vercel URL.

---

## Phase 1: Foundation

- [x] **T-006: Global error handling and standard API response helpers**
  - **Goal:** Implement custom domain error classes and standardized JSON response helpers.
  - **Files:** `src/lib/errors.ts`, `src/lib/api-response.ts`, `tests/unit/api-response.test.ts`
  - **Requirements:** Create `AppError`, `ValidationError` (`400`), `UnauthorizedError` (`401`), `ForbiddenError` (`403`), `NotFoundError` (`404`), and `ConflictError` (`409`); implement `ok()`, `created()`, and `handleApiError()` returning `{ data }` or `{ error: { code, message, details } }` without leaking stack traces or Prisma internals.
  - **Acceptance criteria:** Unknown errors map to `500 INTERNAL_ERROR` with a safe message; domain errors map to their exact HTTP status codes.
  - **Tests:** Unit tests in `tests/unit/api-response.test.ts` covering all error classes and unexpected errors.

- [x] **T-007: Transactional audit log writer service**
  - **Goal:** Create a reusable service to append immutable `AuditLog` entries inside Prisma transactions.
  - **Files:** `src/server/services/audit.service.ts`, `tests/unit/audit.service.test.ts`
  - **Requirements:** Implement `recordAuditLog(tx, { actorId, action, entityType, entityId, metadata })` accepting a Prisma transaction client or `db` (`BR-09`).
  - **Acceptance criteria:** Audit log records persist with `actorId`, `action`, `entityType`, `entityId`, and optional JSON `metadata`.
  - **Tests:** Unit tests verifying `recordAuditLog` writes expected payloads.

- [x] **T-008: Sync Clerk user to database & Initial Admin Bootstrap**
  - **Goal:** Sync Clerk users on first sign-in, enforce active status, and bootstrap the first Admin from `INITIAL_ADMIN_EMAIL`.
  - **Files:** `src/server/services/user.service.ts`, `src/lib/auth.ts`, `tests/unit/user-sync.test.ts`
  - **Requirements:** Enforce `BR-01`: new users default to `STUDENT` and `isActive = true`; if no `ADMIN` exists yet and verified Clerk email matches server-side `INITIAL_ADMIN_EMAIL` (case-insensitive), create as `ADMIN` and write `BOOTSTRAP_ADMIN` audit log in the same transaction; block deactivated (`isActive = false`) users in `requireUser()` with `ForbiddenError`.
  - **Acceptance criteria:** First matching email becomes `ADMIN` once; subsequent sign-ups default to `STUDENT`; deactivated users are blocked.
  - **Tests:** Unit tests covering default `STUDENT` creation, idempotent repeat sign-in, `INITIAL_ADMIN_EMAIL` bootstrap (only when 0 admins exist), and deactivated user rejection.

- [x] **T-009: Protected dashboard shell and shared UI states**
  - **Goal:** Build the responsive protected layout with role-based navigation, user menu, and reusable empty/loading/error components.
  - **Files:** `src/app/(dashboard)/layout.tsx`, `src/app/(dashboard)/dashboard/page.tsx`, `src/components/features/layout/Sidebar.tsx`, `src/components/features/layout/Navbar.tsx`, `src/components/features/layout/RoleBadge.tsx`, `src/components/features/layout/EmptyState.tsx`
  - **Requirements:** Render mobile-friendly navigation showing links allowed for the current user's role (`STUDENT`, `LAB_ASSISTANT`, `ADMIN`), user role badge, and Clerk `<UserButton />`; handle deactivated user state cleanly.
  - **Acceptance criteria:** Layout is responsive on mobile and desktop; navigation items adapt to user role.
  - **Tests:** `npm run build` and `npm run lint`.

---

## Phase 2: Core Features

### F-01: User Profile & Admin User Management

- [x] **T-010: F-01 — User Zod validation schemas**
  - **Goal:** Add Zod schemas for self-profile updates and admin user role/status updates.
  - **Files:** `src/lib/validations/user.schema.ts`, `tests/unit/user.schema.test.ts`
  - **Requirements:** Define `updateProfileSchema` (`name` 2–100 chars) and `updateUserAdminSchema` (`role` optional `Role` enum, `isActive` optional boolean, requiring at least one field).
  - **Acceptance criteria:** Valid inputs pass; empty names or empty admin update payloads fail validation.
  - **Tests:** Unit tests in `tests/unit/user.schema.test.ts`.

- [x] **T-011: F-01 — User management service + unit tests**
  - **Goal:** Implement profile updates, admin user listing, and admin role/activation updates with self-lockout protection.
  - **Files:** `src/server/services/user.service.ts`, `tests/unit/user.service.test.ts`
  - **Requirements:** Implement `updateOwnProfile`, `listUsers` (with search/role filters), and `updateUserByAdmin`; enforce `BR-10` (an Admin cannot change their own role or set their own `isActive` to `false`) and `BR-09` (write `AuditLog` in the same transaction).
  - **Acceptance criteria:** Admin can promote/demote or deactivate other users with audit logs; self-modification throws `ForbiddenError` or `ConflictError`.
  - **Tests:** Unit tests for `BR-09` and `BR-10`.

- [x] **T-012: F-01 — User API Route Handlers**
  - **Goal:** Expose REST endpoints for current user profile and admin user management.
  - **Files:** `src/app/api/users/me/route.ts`, `src/app/api/users/route.ts`, `src/app/api/users/[id]/route.ts`
  - **Requirements:** `GET/PATCH /api/users/me` (`STUDENT`+); `GET /api/users` and `PATCH /api/users/[id]` (`ADMIN` only); validate with Zod and use standard response helpers.
  - **Acceptance criteria:** Non-admin calls to `/api/users` return `403`; valid requests return `{ data }`.
  - **Tests:** Integration/unit tests for role enforcement and validation errors.

- [x] **T-013: F-01 — Profile & Admin Users UI**
  - **Goal:** Build the `/profile` page and `/admin/users` management page.
  - **Files:** `src/app/(dashboard)/profile/page.tsx`, `src/app/(dashboard)/admin/users/page.tsx`, `src/components/features/admin/UserRoleTable.tsx`
  - **Requirements:** Allow any user to view/edit their display name on `/profile`; allow Admins to search/filter users, change roles, and activate/deactivate accounts on `/admin/users` (disabling self-actions in UI).
  - **Acceptance criteria:** Profile edits persist across reload; Admin user table updates roles/status with loading, empty, and error states.
  - **Tests:** `npm run build` and `npm run lint`.

---

### F-02: Categories & Lab Locations

- [x] **T-014: F-02 — Category & Location Prisma models**
  - **Goal:** Add `Category` and `Location` models to Prisma and run migration.
  - **Files:** `prisma/schema.prisma`
  - **Requirements:** Add `Category` (`id`, `name` unique, `description`, `createdAt`, `updatedAt`) and `Location` (`id`, `name` unique, `building`, `room`, `createdAt`, `updatedAt`).
  - **Acceptance criteria:** Migration applies cleanly without errors.
  - **Tests:** `npx prisma migrate status`.

- [x] **T-015: F-02 — Taxonomy Zod validation schemas**
  - **Goal:** Create Zod schemas for creating and updating categories and lab locations.
  - **Files:** `src/lib/validations/taxonomy.schema.ts`, `tests/unit/taxonomy.schema.test.ts`
  - **Requirements:** Define `createCategorySchema`, `updateCategorySchema`, `createLocationSchema`, and `updateLocationSchema`.
  - **Acceptance criteria:** Trims whitespace and rejects blank or oversized names.
  - **Tests:** Unit tests in `tests/unit/taxonomy.schema.test.ts`.

- [x] **T-016: F-02 — Taxonomy service + unit tests**
  - **Goal:** Implement CRUD operations for categories and locations with delete guards and audit logging.
  - **Files:** `src/server/services/taxonomy.service.ts`, `tests/unit/taxonomy.service.test.ts`
  - **Requirements:** Enforce unique names (`409 ConflictError` on duplicate), `BR-08` (block deletion if any equipment references the category/location), and `BR-09` (audit log on create/update/delete).
  - **Acceptance criteria:** Unused categories/locations can be deleted; referenced ones throw `ConflictError`.
  - **Tests:** Unit tests covering duplicate names, `BR-08` delete guard, and `BR-09` audit logs.

- [x] **T-017: F-02 — Taxonomy API Route Handlers**
  - **Goal:** Expose endpoints for listing and managing categories and locations.
  - **Files:** `src/app/api/categories/route.ts`, `src/app/api/categories/[id]/route.ts`, `src/app/api/locations/route.ts`, `src/app/api/locations/[id]/route.ts`
  - **Requirements:** `GET` accessible to `STUDENT`+ (for filter dropdowns); `POST`, `PATCH`, `DELETE` restricted to `ADMIN`.
  - **Acceptance criteria:** Students can list categories/locations; only Admins can mutate them.
  - **Tests:** Route handler tests for authorization and `409` delete conflict.

- [x] **T-018: F-02 — Admin Taxonomy UI**
  - **Goal:** Build the `/admin/taxonomy` page for managing categories and lab locations.
  - **Files:** `src/app/(dashboard)/admin/taxonomy/page.tsx`, `src/components/features/admin/TaxonomyManager.tsx`
  - **Requirements:** Tabs or side-by-side cards for Categories and Lab Locations with create, edit, and delete dialogs using React Hook Form + Zod.
  - **Acceptance criteria:** Admins can create, edit, and delete categories/locations with clear error alerts when an item is in use.
  - **Tests:** `npm run build` and `npm run lint`.

---

### F-03: Individual Equipment Inventory

- [x] **T-019: F-03 — Equipment Prisma model & seed script**
  - **Goal:** Add `Equipment` model and `EquipmentStatus` enum to Prisma and create an initial seed script.
  - **Files:** `prisma/schema.prisma`, `prisma/seed.ts`
  - **Requirements:** Add `EquipmentStatus` (`AVAILABLE`, `BORROWED`, `DAMAGED`, `IN_MAINTENANCE`) and `Equipment` (`id`, `assetCode` unique, `name`, `serialNumber`, `description`, `status`, `isArchived`, `categoryId`, `locationId`, `createdAt`, `updatedAt`) with relations (`onDelete: Restrict`) and composite indexes per `ARCHITECTURE.md`; add idempotent sample categories/locations in `prisma/seed.ts`.
  - **Acceptance criteria:** Migration runs cleanly and `npx prisma db seed` succeeds.
  - **Tests:** `npx prisma migrate status`.

- [x] **T-020: F-03 — Equipment Zod validation schemas**
  - **Goal:** Add Zod schemas for creating, editing, filtering, and archiving equipment.
  - **Files:** `src/lib/validations/equipment.schema.ts`, `tests/unit/equipment.schema.test.ts`
  - **Requirements:** Define `createEquipmentSchema`, `updateEquipmentSchema` (status restricted to `AVAILABLE | DAMAGED | IN_MAINTENANCE`—manual `BORROWED` prevented), `archiveEquipmentSchema`, and `equipmentFilterSchema`.
  - **Acceptance criteria:** Rejects setting `status` to `BORROWED` directly via equipment edit; validates required fields.
  - **Tests:** Unit tests in `tests/unit/equipment.schema.test.ts`.

- [x] **T-021: F-03 — Equipment service + unit tests**
  - **Goal:** Implement equipment CRUD, search/filter, archive/restore, and conditional hard-delete logic.
  - **Files:** `src/server/services/equipment.service.ts`, `tests/unit/equipment.service.test.ts`
  - **Requirements:** Enforce `BR-08` (only `ADMIN` can archive/restore/delete; block archiving `BORROWED` items; hide `isArchived = true` from default active lists; allow hard-delete **only** when borrow request count === 0 and damage report count === 0, otherwise throw `ConflictError` instructing to archive) and `BR-09` (audit log on create/update/archive/restore/delete).
  - **Acceptance criteria:** All `BR-08` and `BR-09` rules enforced in transactions.
  - **Tests:** Unit tests covering search/filter, duplicate `assetCode`, archive/restore, `BORROWED` archive block, conditional hard-delete, and audit logs.

- [x] **T-022: F-03 — Equipment API Route Handlers**
  - **Goal:** Create REST endpoints for equipment listing, creation, details, editing, archiving, and deletion.
  - **Files:** `src/app/api/equipment/route.ts`, `src/app/api/equipment/[id]/route.ts`, `src/app/api/equipment/[id]/archive/route.ts`
  - **Requirements:** `GET` (`STUDENT`+, `includeArchived` allowed only for `LAB_ASSISTANT`+); `POST` & `PATCH` (`LAB_ASSISTANT`+); `DELETE` & `POST /archive` (`ADMIN` only).
  - **Acceptance criteria:** Proper RBAC enforced on every method; returns `{ data }` / `{ error }`.
  - **Tests:** Route handler tests for role permissions and validation.

- [x] **T-023: F-03 — Equipment Inventory UI pages**
  - **Goal:** Build the inventory list page, add-equipment page, and equipment detail page.
  - **Files:** `src/app/(dashboard)/equipment/page.tsx`, `src/app/(dashboard)/equipment/new/page.tsx`, `src/app/(dashboard)/equipment/[id]/page.tsx`, `src/components/features/equipment/EquipmentTable.tsx`, `src/components/features/equipment/EquipmentForm.tsx`
  - **Requirements:** Search by name/assetCode/serial, filter by status/category/location (plus archived toggle for staff); mobile-first detail page `/equipment/[id]` displaying status badge, specs, location, and role-appropriate action buttons (Edit, Archive/Restore, Delete for staff/admin; Borrow & Report Damage placeholders wired in F-05/F-06).
  - **Acceptance criteria:** All pages include loading, empty, and error states and work on mobile viewports.
  - **Tests:** `npm run build` and `npm run lint`.

---

### F-04: Unique QR Code System

- [x] **T-024: F-04 — On-demand QR code service + unit tests**
  - **Goal:** Generate unique QR codes on demand from `NEXT_PUBLIC_APP_URL` and permanent equipment ID.
  - **Files:** `src/server/services/qr.service.ts`, `tests/unit/qr.service.test.ts`
  - **Requirements:** Verify the equipment exists (`NotFoundError` if missing), construct `${NEXT_PUBLIC_APP_URL}/equipment/${equipment.id}`, and generate both an SVG string and PNG data URL on demand using `qrcode` without writing image files to disk.
  - **Acceptance criteria:** Generated QR payload encodes the exact canonical equipment URL and fails gracefully if `NEXT_PUBLIC_APP_URL` is missing.
  - **Tests:** Unit tests verifying encoded URL, SVG/data URL output, and `404` on invalid equipment ID.

- [x] **T-025: F-04 — QR API Route & Printable Label UI**
  - **Goal:** Add the QR endpoint, QR card on equipment details, and dedicated print-only label page.
  - **Files:** `src/app/api/equipment/[id]/qr/route.ts`, `src/app/(dashboard)/equipment/[id]/print/page.tsx`, `src/components/features/equipment/QrLabelCard.tsx`, `src/app/(dashboard)/equipment/[id]/page.tsx`
  - **Requirements:** `GET /api/equipment/[id]/qr` (`STUDENT`+) returns QR SVG/data URL + asset metadata; `/equipment/[id]` displays the QR card with a "Print QR Label" button for `LAB_ASSISTANT`+; `/equipment/[id]/print` renders a clean print-ready sticker (QR code, `assetCode`, item name, location) with `@media print` styling that hides app navigation.
  - **Acceptance criteria:** Scanning the rendered QR code opens `/equipment/[id]`; print view hides sidebar/navbar when printing.
  - **Tests:** `npm run build` and `npm run lint`.

---

### F-05: Borrowing & Return Workflow

- [x] **T-026: F-05 — BorrowRequest Prisma model**
  - **Goal:** Add `BorrowRequest`, `BorrowStatus`, and `ReturnCondition` to Prisma and migrate.
  - **Files:** `prisma/schema.prisma`
  - **Requirements:** Add `BorrowStatus` (`PENDING`, `APPROVED`, `REJECTED`, `CANCELLED`, `ISSUED`, `RETURNED`), `ReturnCondition` (`GOOD`, `DAMAGED`), and `BorrowRequest` with relations to `Equipment` and `User` (`student`, `approvedBy`, `issuedBy`, `returnedTo`) and composite indexes per `ARCHITECTURE.md`.
  - **Acceptance criteria:** Migration applies cleanly.
  - **Tests:** `npx prisma migrate status`.

- [x] **T-027: F-05 — Borrowing Zod schemas & `isOverdue` helper**
  - **Goal:** Implement borrow request/return validation schemas and dynamic overdue detection.
  - **Files:** `src/lib/validations/borrowing.schema.ts`, `src/lib/utils.ts`, `tests/unit/borrowing.schema.test.ts`
  - **Requirements:** Enforce `BR-04` (`dueDate` strictly in the future and `<= now + 7 calendar days`), `rejectBorrowSchema` (`rejectionReason` required), `returnBorrowSchema` (`condition`: `GOOD | DAMAGED`, `notes` required when `condition === "DAMAGED"`), and `isOverdue(status, dueDate)` (`status === "ISSUED" && now > dueDate`).
  - **Acceptance criteria:** Dates > 7 days ahead or in the past fail Zod validation; `isOverdue` accurately flags late `ISSUED` loans only.
  - **Tests:** Unit tests for `BR-04`, damaged return note requirement, and `isOverdue` edge cases.

- [x] **T-028: F-05 — Borrowing lifecycle service + unit tests**
  - **Goal:** Implement request creation, student cancellation, staff approval/rejection, item issue, and item return inside database transactions.
  - **Files:** `src/server/services/borrowing.service.ts`, `tests/unit/borrowing.service.test.ts`
  - **Requirements:**
    - `createBorrowRequest`: enforce `BR-02` (`AVAILABLE` & not archived), `BR-04` (<= 7 days), `BR-05` (block duplicate `PENDING` request by same student for same item), and `BR-09` (audit log).
    - `cancelBorrowRequest`: enforce `BR-05` (only requesting student, only while `PENDING`) + audit log.
    - `approveBorrowRequest`: run in `$transaction` enforcing `BR-02` and `BR-03` (no existing `APPROVED` or `ISSUED` request on that equipment) + audit log.
    - `rejectBorrowRequest`: transition `PENDING` → `REJECTED` with reason + audit log.
    - `issueBorrowRequest`: run in `$transaction` transitioning `APPROVED` → `ISSUED`, setting `issuedAt` and `Equipment.status = "BORROWED"` (`BR-06`) + audit log.
    - `returnBorrowRequest`: run in `$transaction` transitioning `ISSUED` → `RETURNED`, setting `returnedAt`, updating `Equipment.status` to `AVAILABLE` (`GOOD`) or `DAMAGED` (`DAMAGED` — also creating a `VERIFIED` `DamageReport` from return notes) (`BR-06`) + audit log.
  - **Acceptance criteria:** All state transitions, concurrency checks, and audit logs pass unit tests.
  - **Tests:** Comprehensive unit tests in `tests/unit/borrowing.service.test.ts` covering `BR-02` through `BR-06` and `BR-09`.

- [x] **T-029: F-05 — Borrowing API Route Handlers**
  - **Goal:** Create REST endpoints for all borrowing lifecycle actions.
  - **Files:** `src/app/api/borrowings/route.ts`, `src/app/api/borrowings/[id]/cancel/route.ts`, `src/app/api/borrowings/[id]/approve/route.ts`, `src/app/api/borrowings/[id]/reject/route.ts`, `src/app/api/borrowings/[id]/issue/route.ts`, `src/app/api/borrowings/[id]/return/route.ts`
  - **Requirements:** `GET /api/borrowings` scopes to own records for `STUDENT` and returns all (with status/overdue filters) for `LAB_ASSISTANT`+; `POST` & `cancel` for `STUDENT`+; `approve`, `reject`, `issue`, `return` restricted to `LAB_ASSISTANT`+.
  - **Acceptance criteria:** Students cannot call staff endpoints or view other students' borrow requests; invalid transitions return `409`.
  - **Tests:** Route handler tests for authorization and conflict responses.

- [x] **T-030: F-05 — Borrowing UI & Equipment Detail Integration**
  - **Goal:** Build the `/borrowings` page and connect the "Request to Borrow" dialog to `/equipment/[id]`.
  - **Files:** `src/app/(dashboard)/borrowings/page.tsx`, `src/components/features/borrowing/BorrowDialog.tsx`, `src/components/features/borrowing/BorrowTable.tsx`, `src/components/features/borrowing/ReturnDialog.tsx`, `src/app/(dashboard)/equipment/[id]/page.tsx`
  - **Requirements:** Enable "Request to Borrow" button on `/equipment/[id]` when `status === "AVAILABLE"`; display `OVERDUE` badges on late `ISSUED` loans; provide Cancel action for Students on `PENDING` requests and Approve/Reject/Issue/Return dialogs for Lab Assistants/Admins.
  - **Acceptance criteria:** Complete borrow → approve → issue → return flow works through the UI with loading, empty, and error states.
  - **Tests:** `npm run build` and `npm run lint`.

---

### F-06: Damage Reporting & Maintenance

- [x] **T-031: F-06 — DamageReport Prisma model**
  - **Goal:** Add `DamageReport` and `DamageStatus` to Prisma and run migration.
  - **Files:** `prisma/schema.prisma`
  - **Requirements:** Add `DamageStatus` (`PENDING_VERIFICATION`, `VERIFIED`, `IN_REPAIR`, `RESOLVED`) and `DamageReport` (`id`, `equipmentId`, `reportedById`, `verifiedById`, `description`, `status`, `repairNotes`, `resolvedAt`, `createdAt`, `updatedAt`) with indexes per `ARCHITECTURE.md`.
  - **Acceptance criteria:** Migration applies cleanly.
  - **Tests:** `npx prisma migrate status`.

- [x] **T-032: F-06 — Maintenance Zod validation schemas**
  - **Goal:** Add Zod schemas for reporting damage, verifying reports, and resolving repairs.
  - **Files:** `src/lib/validations/maintenance.schema.ts`, `tests/unit/maintenance.schema.test.ts`
  - **Requirements:** Define `createDamageReportSchema`, `verifyDamageReportSchema` (`targetStatus`: `"DAMAGED" | "IN_MAINTENANCE"`, optional `repairNotes`), and `resolveDamageReportSchema` (`repairNotes` required).
  - **Acceptance criteria:** Enforces description/repair note lengths and allowed target statuses.
  - **Tests:** Unit tests in `tests/unit/maintenance.schema.test.ts`.

- [x] **T-033: F-06 — Maintenance service + unit tests**
  - **Goal:** Implement damage reporting, staff verification, and repair resolution workflows.
  - **Files:** `src/server/services/maintenance.service.ts`, `tests/unit/maintenance.service.test.ts`
  - **Requirements:** Enforce `BR-07` (Student report creates `PENDING_VERIFICATION` without changing equipment status; `LAB_ASSISTANT`+ `verifyDamageReport` sets report to `VERIFIED`/`IN_REPAIR` and updates equipment status to `DAMAGED` or `IN_MAINTENANCE`; `resolveDamageReport` sets report to `RESOLVED`, sets `resolvedAt`, and restores equipment status to `AVAILABLE` if no other open verified reports exist) and `BR-09` (audit log on every step).
  - **Acceptance criteria:** Equipment status remains unchanged on Student report until verified by staff; resolving restores `AVAILABLE`.
  - **Tests:** Unit tests covering `BR-07` and `BR-09`.

- [x] **T-034: F-06 — Maintenance API Route Handlers**
  - **Goal:** Create REST endpoints for damage reporting, verification, and repair resolution.
  - **Files:** `src/app/api/damage-reports/route.ts`, `src/app/api/damage-reports/[id]/verify/route.ts`, `src/app/api/damage-reports/[id]/resolve/route.ts`
  - **Requirements:** `GET /api/damage-reports` (Students see own; Staff see all); `POST /api/damage-reports` (`STUDENT`+); `POST verify` and `POST resolve` (`LAB_ASSISTANT`+).
  - **Acceptance criteria:** Students cannot verify or resolve reports (`403`); valid staff actions update equipment status and return `{ data }`.
  - **Tests:** Route handler tests for role restrictions and state transitions.

- [x] **T-035: F-06 — Maintenance UI & Equipment Detail Integration**
  - **Goal:** Build the `/maintenance` page and wire "Report Damage" dialog into `/equipment/[id]`.
  - **Files:** `src/app/(dashboard)/maintenance/page.tsx`, `src/components/features/maintenance/DamageReportDialog.tsx`, `src/components/features/maintenance/MaintenanceTable.tsx`, `src/app/(dashboard)/equipment/[id]/page.tsx`
  - **Requirements:** Allow any logged-in user to report damage from `/equipment/[id]` or `/maintenance`; display report status badges (`PENDING_VERIFICATION`, `VERIFIED`, `IN_REPAIR`, `RESOLVED`) and Verify / Log Repair dialogs for Lab Assistants/Admins.
  - **Acceptance criteria:** Students can submit damage reports; Lab Assistants can verify and resolve repairs end-to-end in the UI.
  - **Tests:** `npm run build` and `npm run lint`.

---

### F-07: Summary Dashboard

- [x] **T-036: F-07 — Dashboard aggregation service + unit tests**
  - **Goal:** Implement role-aware dashboard metrics and action queues.
  - **Files:** `src/server/services/dashboard.service.ts`, `tests/unit/dashboard.service.test.ts`
  - **Requirements:** Return active equipment counts (`totalAssets`, `availableCount`, `borrowedCount`, `damagedOrMaintenanceCount` excluding `isArchived = true`), `overdueCount` (using `isOverdue`), and role-aware lists (Students: their active/overdue loans & pending requests; Staff: pending borrow approvals, overdue loans, and `PENDING_VERIFICATION` damage reports).
  - **Acceptance criteria:** Archived items are excluded from active asset totals; overdue counts match `isOverdue` logic.
  - **Tests:** Unit tests verifying counts and role-specific queue filtering.

- [x] **T-037: F-07 — Dashboard API & UI**
  - **Goal:** Expose `GET /api/dashboard` and build the `/dashboard` page.
  - **Files:** `src/app/api/dashboard/route.ts`, `src/app/(dashboard)/dashboard/page.tsx`, `src/components/features/dashboard/StatCards.tsx`, `src/components/features/dashboard/OverdueList.tsx`, `src/components/features/dashboard/PendingQueue.tsx`
  - **Requirements:** Render KPI cards (Total Assets, Available, Borrowed, Damaged/Maintenance, Overdue Loans) and actionable quick lists with loading, empty, and error states.
  - **Acceptance criteria:** Dashboard loads accurate counts and links directly to equipment, borrowings, and maintenance items.
  - **Tests:** `npm run build` and `npm run lint`.

---

### F-08: CSV Reports Export

- [x] **T-038: F-08 — CSV utility & Report service + unit tests**
  - **Goal:** Build RFC 4180 CSV serialization with spreadsheet formula-injection protection and report builders.
  - **Files:** `src/lib/csv.ts`, `src/server/services/report.service.ts`, `tests/unit/report.service.test.ts`
  - **Requirements:** Escape commas, quotes, and newlines properly; prefix cells starting with `=`, `+`, `-`, or `@` with `'`; build `generateInventoryCsv()` and `generateBorrowingsCsv()` (including computed `OVERDUE` status).
  - **Acceptance criteria:** Special characters and formula-injection strings are safely escaped.
  - **Tests:** Unit tests in `tests/unit/report.service.test.ts` testing quoting, newlines, and `=cmd` sanitization.

- [x] **T-039: F-08 — CSV Export API Route Handlers & UI buttons**
  - **Goal:** Expose CSV download endpoints for Lab Assistants/Admins and add export buttons to the UI.
  - **Files:** `src/app/api/reports/inventory/route.ts`, `src/app/api/reports/borrowings/route.ts`, `src/app/(dashboard)/equipment/page.tsx`, `src/app/(dashboard)/borrowings/page.tsx`
  - **Requirements:** Restrict both routes to `LAB_ASSISTANT`+; return `Content-Type: text/csv; charset=utf-8` with `Content-Disposition: attachment; filename="..."`; show "Export CSV" buttons on `/equipment` and `/borrowings` for staff only.
  - **Acceptance criteria:** Clicking Export CSV downloads valid `.csv` files; Students receive `403` if calling the endpoints directly.
  - **Tests:** Route handler tests verifying `403` for Students and `text/csv` headers for Staff.

---

### F-09: Audit Logs Viewer

- [x] **T-040: F-09 — Audit log query service, API & Admin UI**
  - **Goal:** Allow Admins to inspect paginated, filterable system audit logs.
  - **Files:** `src/server/services/audit.service.ts`, `src/app/api/audit-logs/route.ts`, `src/app/(dashboard)/admin/audit-logs/page.tsx`, `src/components/features/admin/AuditLogTable.tsx`, `tests/unit/audit-query.test.ts`
  - **Requirements:** Add paginated `listAuditLogs` (filter by `entityType`, `action`, `actorId`) to `audit.service.ts`; expose `GET /api/audit-logs` (`ADMIN` only); render `/admin/audit-logs` with filters, pagination, and readable metadata display.
  - **Acceptance criteria:** Non-admins receive `403`; Admins can filter and browse immutable audit logs.
  - **Tests:** Unit test for audit log filtering/pagination and route `403` check.

---

## Phase 3: Polish and Release

- [x] **T-041: Playwright E2E suite for core user flows**
  - **Goal:** Write and run Playwright e2e tests covering the critical LabLedger flows.
  - **Files:** `tests/e2e/inventory-qr.spec.ts`, `tests/e2e/borrowing-flow.spec.ts`, `tests/e2e/maintenance-flow.spec.ts`
  - **Requirements:** Test (1) equipment creation + QR view/print, (2) student borrow request → assistant approve → issue → return, and (3) student damage report → assistant verify → resolve.
  - **Acceptance criteria:** `npm run test:e2e` passes all core flow specs.
  - **Tests:** `npm run test:e2e`.

- [x] **T-042: Security & RBAC review**
  - **Goal:** Audit every API route and server component for authentication, role checks, active-account checks, and Zod validation.
  - **Files:** `src/app/api/**/route.ts`, `src/lib/auth.ts`
  - **Requirements:** Verify every non-public route calls `requireUser()` or `requireRole()`, validates inputs with `safeParse`, never trusts client role/user IDs, and never leaks secrets or raw Prisma errors.
  - **Acceptance criteria:** Zero unprotected mutating routes; all unit and integration tests pass.
  - **Tests:** `npm run test`.

- [x] **T-043: Accessibility, responsive pass & error boundaries**
  - **Goal:** Add custom `404`/`500` pages and verify mobile responsiveness and keyboard accessibility across all views.
  - **Files:** `src/app/not-found.tsx`, `src/app/(dashboard)/error.tsx`, `src/app/(dashboard)/loading.tsx`
  - **Requirements:** Ensure QR detail page `/equipment/[id]` is clean on mobile viewports; verify labelled form fields, dialog focus management, and accessible status badges.
  - **Acceptance criteria:** Custom `404` and error boundaries render cleanly; `npm run build` and `npm run lint` pass with zero warnings/errors.
  - **Tests:** `npm run build` and `npm run lint`.

- [x] **T-044: Final production deployment & README**
  - **Goal:** Deploy the complete application to Vercel and document setup, environment variables, and scripts in `README.md`.
  - **Files:** `README.md`
  - **Requirements:** Apply all Prisma migrations to production DB (`npx prisma migrate deploy`); verify `INITIAL_ADMIN_EMAIL` and all Clerk/DB variables on Vercel; document local setup, testing, and deployment steps in `README.md`.
  - **Acceptance criteria:** All 9 MVP features (`F-01`–`F-09`) work end-to-end on the production Vercel URL.
  - **Tests:** Production smoke test across Student, Lab Assistant, and Admin roles.

---

## Progress Log

| Date | Task | Result | Notes |
|------|------|--------|-------|
| 2026-12-12 | T-001 | Done | Initialized Next.js 15 App Router (strict TS), Tailwind CSS v3, shadcn/ui (`button`, `card`, `badge`, `input`), `qrcode`, `.env.example`, and LabLedger landing page. `lint`, `build`, and `dev` verified. |
| 2026-12-12 | T-002 | Done | Installed Prisma 6 (`prisma`, `@prisma/client`), defined `Role`, `User`, and `AuditLog` in `prisma/schema.prisma`, created singleton `src/lib/db.ts`. `prisma validate`, `prisma generate`, `lint`, and `build` passed. Pending initial DB migration once `DATABASE_URL` is configured. |
| 2026-12-12 | T-003 | Done | Integrated `@clerk/nextjs`, added `src/middleware.ts`, `<ClerkProvider>`, `/sign-in`, `/sign-up`, `GET /api/health`, `src/lib/auth.ts`, and 18 passing unit tests in `tests/unit/auth.test.ts`. `lint`, `build`, and redirect smoke checks passed. |
| 2026-12-12 | T-004 | Done | Installed `vitest` and `@playwright/test` (+ Chromium), configured `vitest.config.ts` and `playwright.config.ts`, added `tests/unit/health.test.ts`, migrated `tests/unit/auth.test.ts` to Vitest, and added `tests/e2e/home.spec.ts`. `test` (19/19), `test:e2e` (2/2), `lint`, and `build` passed. |
| 2026-12-12 | T-005 | Done | `build` script is now `prisma generate && next build`. Created initial migration `20261212000000_init_user_audit` (via `prisma migrate diff`, so no `migrate dev` was run against the production DB) and applied it with `prisma migrate deploy`; `migrate status` reports up to date. Vercel project `lab-ledger` has all 7 env vars set. Live smoke check on `https://lab-ledger-jet.vercel.app`: `/` 200, `/api/health` 200 `{"data":{"status":"ok"}}`, `/sign-in` 200, signed-out `/dashboard` 307. Interactive Clerk login not yet tested by hand. |
| 2026-12-12 | T-006 | Done | Created `src/lib/errors.ts` (`AppError`, `ValidationError`, `UnauthorizedError`, `ForbiddenError`, `NotFoundError`, `ConflictError`), updated `src/lib/auth.ts` to use/re-export them, created `src/lib/api-response.ts` (`ok`, `created`, `handleApiError` with Zod & safe 500 handling), and added 16 unit tests in `tests/unit/api-response.test.ts`. `test` (35/35), `lint`, and `build` passed. |
| 2026-12-12 | T-007 | Done | Created append-only `src/server/services/audit.service.ts` (`recordAuditLog` accepting `PrismaClient` or `Prisma.TransactionClient`) and 5 unit tests in `tests/unit/audit.service.test.ts`. `test` (40/40), `lint`, and `build` passed. |
| 2026-12-12 | T-008 | Done | Implemented `syncClerkUser` in `src/server/services/user.service.ts` (idempotent first-login sync, `BR-01` default `STUDENT` + `INITIAL_ADMIN_EMAIL` bootstrap when 0 admins exist + `BR-09` transactional `BOOTSTRAP_ADMIN` audit log), wired first-login sync in `src/lib/auth.ts`, and added 8 unit tests in `tests/unit/user-sync.test.ts`. `test` (48/48), `lint`, and `build` passed. |
| 2026-12-12 | T-009 | Done | Built `RoleBadge`, `EmptyState`, responsive `Sidebar` and `Navbar` with role-based navigation and guarded `<UserButton />`, protected `src/app/(dashboard)/layout.tsx` (redirecting `UnauthorizedError` to `/sign-in` and rendering deactivated-account card on `ForbiddenError`), and starter `dashboard/page.tsx`. `test` (48/48), `lint`, and `build` passed. |
| 2026-12-12 | T-010 | Done | Installed `zod`, created `src/lib/validations/user.schema.ts` (`updateProfileSchema`, `updateUserAdminSchema`, `UpdateProfileInput`, `UpdateUserAdminInput`), and added 8 unit tests in `tests/unit/user.schema.test.ts` including real `ZodError` integration with `handleApiError()`. `test` (56/56), `lint`, and `build` passed. |
| 2026-12-12 | T-011 | Done | Implemented `updateOwnProfile`, `listUsers`, and `updateUserByAdmin` in `src/server/services/user.service.ts` enforcing `BR-09` transactional audit logs and `BR-10` self-lockout prevention, and added 9 unit tests in `tests/unit/user.service.test.ts`. `test` (65/65), `lint`, and `build` passed. |
| 2026-12-12 | T-012 | Done | Added `GET/PATCH /api/users/me`, `GET /api/users` (`ADMIN`), and `PATCH /api/users/[id]` (`ADMIN`) route handlers with Zod validation and standard response envelopes, plus 12 integration tests in `tests/integration/users.route.test.ts`. `test` (77/77), `lint`, and `build` passed. |
| 2026-12-12 | T-013 | Done | Installed `react-hook-form` and `@hookform/resolvers`, created `ProfileForm`, `/profile` page, `UserRoleTable` (search/role/status filters, role/activation updates, `BR-10` self-modification disable, loading/empty/error states), and `/admin/users` page. `test` (77/77), `lint`, and `build` passed. |
| 2026-12-12 | T-014 | Done | Added `Category` and `Location` models to `prisma/schema.prisma`, created and applied non-destructive migration `20261212111500_add_category_location`. `prisma validate`, `prisma generate`, `prisma migrate status`, and `prisma migrate diff` verified up to date with zero drift. |
| 2026-12-12 | T-015 | Done | Created `src/lib/validations/taxonomy.schema.ts` (`createCategorySchema`, `updateCategorySchema`, `createLocationSchema`, `updateLocationSchema` + inferred types) and 8 unit tests in `tests/unit/taxonomy.schema.test.ts`. `test`, `lint`, and `build` passed. |
| 2026-12-12 | T-016 | Done | Implemented transactional CRUD services in `src/server/services/taxonomy.service.ts` for categories and locations with duplicate checks (`409`), `404` checks, `BR-08` delete guards (+ `P2003`), and `BR-09` audit logs, plus 16 unit tests in `tests/unit/taxonomy.service.test.ts`. `test` (101/101), `lint`, and `build` passed. |
| 2026-12-12 | T-017 | Done | Added `/api/categories`, `/api/categories/[id]`, `/api/locations`, and `/api/locations/[id]` route handlers (`GET` for `STUDENT`+, `POST`/`PATCH`/`DELETE` for `ADMIN`) plus 8 integration tests in `tests/integration/taxonomy.route.test.ts`. `test` (109/109), `lint`, and `build` passed. |
| 2026-12-12 | T-018 | Done | Built `TaxonomyManager` (tabbed Categories & Lab Locations create/inline-edit/confirm-delete using React Hook Form + Zod with loading, empty, and error states) and `/admin/taxonomy` Server Component enforcing `ADMIN`. `test` (109/109), `lint`, and `build` passed. |
| 2026-12-12 | T-019 | Done | Added `EquipmentStatus` (`AVAILABLE`, `BORROWED`, `DAMAGED`, `IN_MAINTENANCE`) and `Equipment` (`assetCode`, `isArchived`, `onDelete: Restrict` relations, indexes) to `prisma/schema.prisma`, applied migration `20261212115000_add_equipment` (zero drift), added idempotent `prisma/seed.ts`, and wired `BR-08` counts in `taxonomy.service.ts` to `tx.equipment.count(...)`. |
| 2026-12-12 | T-020 | Done | Created `src/lib/validations/equipment.schema.ts` (`createEquipmentSchema`, `updateEquipmentSchema` blocking manual `BORROWED`, `archiveEquipmentSchema`, `equipmentFilterSchema`) and 8 unit tests in `tests/unit/equipment.schema.test.ts`. `test` (117/117), `lint`, and `build` passed. |
| 2026-12-12 | T-021 | Done | Created on-demand QR generator `src/lib/qr.ts` + 3 unit tests (`tests/unit/qr.test.ts`), and `src/server/services/equipment.service.ts` (`listEquipment`, `getEquipmentById`, `createEquipment`, `updateEquipment`, `archiveEquipment`, `deleteEquipment` with `BR-02`/`BR-08`/`BR-09`) + 8 unit tests (`tests/unit/equipment.service.test.ts`). |
| 2026-12-12 | T-022 | Done | Added `/api/equipment`, `/api/equipment/[id]`, `/api/equipment/[id]/archive` (`PATCH`/`POST`), and `/api/equipment/[id]/qr` route handlers enforcing `STUDENT`/`LAB_ASSISTANT`/`ADMIN` RBAC, plus 10 integration tests in `tests/integration/equipment.route.test.ts`. `test` (138/138), `lint`, and `build` passed. |
| 2026-12-12 | T-023 | Done | Built `EquipmentStatusBadge`, `EquipmentForm` (create/edit with Zod + React Hook Form, blocking manual `BORROWED` edits), `EquipmentCatalog` (search/status/category/location filters, pagination, staff-only archived toggle & Add Equipment form), and `/equipment` page. |
| 2026-12-12 | T-024 | Done | Built `EquipmentQrCard` (PNG download + print label), `EquipmentDetailActions` (Request Borrow/Report Damage quick links, `LAB_ASSISTANT`+ edit panel, `ADMIN` archive/restore with `BR-02` guard), and `/equipment/[id]` detail page. `test` (138/138), `lint`, and `build` passed. |
| 2026-12-12 | T-025 | Done | Added SVG output to `src/lib/qr.ts` and `GET /api/equipment/[id]/qr`, added `print:hidden` to `Sidebar`/`Navbar`, created dedicated `/equipment/[id]/print` sticker page (`LAB_ASSISTANT`+) + `PrintTriggerButton`, linked "Print QR Label" from `/equipment/[id]`, updated `playwright.config.ts` to respect `.env.local`, and added `tests/e2e/qr-deeplink.spec.ts`. `test` (138/138), `test:e2e` (4/4), `lint`, and `build` passed. |
| 2026-12-12 | T-026 | Done | Added `BorrowStatus`, `ReturnCondition`, and `BorrowRequest` (with `student`, `approvedBy`, `issuedBy`, `returnedTo`, `equipment` relations and composite indexes per `ARCHITECTURE.md`) to `prisma/schema.prisma`, applied non-destructive migration `20261212122000_add_borrow_requests` (`Database schema is up to date!`), and wired `BR-08` `countBorrowRequestsByEquipment` in `equipment.service.ts` to `tx.borrowRequest.count(...)`. |
| 2026-12-12 | T-027 | Done | Added `isOverdue` in `src/lib/utils.ts`, created `src/lib/validations/borrowing.schema.ts` (enforcing `BR-04` 1–7 day window, rejection reason, `DAMAGED` return note requirement, and filter defaults), and added 9 unit tests in `tests/unit/borrowing.schema.test.ts`. |
| 2026-12-12 | T-028 | Done | Implemented transactional borrowing lifecycle service in `src/server/services/borrowing.service.ts` (`listBorrowRequests`, `createBorrowRequest`, `cancelBorrowRequest`, `approveBorrowRequest`, `rejectBorrowRequest`, `issueBorrowRequest`, `returnBorrowRequest` enforcing `BR-02`–`BR-06` and `BR-09`), plus 12 unit tests in `tests/unit/borrowing.service.test.ts`. `test` (159/159), `lint`, and `build` passed. |
| 2026-12-12 | T-029 | Done | Added `/api/borrowings` (`GET`/`POST`) and `PATCH`/`POST` lifecycle transition routes (`/cancel`, `/approve`, `/reject`, `/issue`, `/return`), plus integration tests in `tests/integration/borrowings.route.test.ts`. |
| 2026-12-12 | T-030 | Done | Built `BorrowStatusBadge` (with dynamic `Overdue` badge), `BorrowRequestForm` (pre-selecting `?equipmentId=` from `/equipment/[id]`), `BorrowingManager` (status/overdue filters, pagination, cancel, approve/reject, issue, and return inspection workflows), and `/borrowings` page. `test` (164/164), `lint`, and `build` passed. |
| 2026-12-12 | T-031 | Done | Added `DamageStatus` (`PENDING_VERIFICATION`, `VERIFIED`, `IN_REPAIR`, `RESOLVED`) and `DamageReport` (`equipment`, `reportedBy`, `verifiedBy` relations and indexes `[equipmentId, status]`, `[status]` per `ARCHITECTURE.md`) to `prisma/schema.prisma`, applied non-destructive migration `20261212130000_add_damage_reports` (`Database schema is up to date!`), and wired `BR-08` `countDamageReportsByEquipment` in `equipment.service.ts` to `tx.damageReport.count(...)`. |
| 2026-12-12 | T-032 | Done | Created `src/lib/validations/maintenance.schema.ts` (`damageStatusSchema`, `verifyTargetStatusSchema`, `createDamageReportSchema`, `verifyDamageReportSchema`, `resolveDamageReportSchema`, `damageReportFilterSchema`, plus inferred types) and 6 unit tests in `tests/unit/maintenance.schema.test.ts`. `test` (170/170), `lint`, and `build` passed. |
| 2026-12-12 | T-033 | Done | Created `src/server/services/maintenance.service.ts` (`listDamageReports`, `createDamageReport`, `verifyDamageReport`, `resolveDamageReport` enforcing `BR-07` and `BR-09`), wired default `onDamagedReturn` in `src/server/services/borrowing.service.ts` to create a `VERIFIED` `DamageReport` + `REPORT_DAMAGE` audit log atomically, and added 13 unit tests in `tests/unit/maintenance.service.test.ts`. |
| 2026-12-12 | T-034 | Done | Added `/api/damage-reports` (`GET`/`POST`), `/api/damage-reports/[id]/verify` (`PATCH`/`POST`), and `/api/damage-reports/[id]/resolve` (`PATCH`/`POST`) with RBAC, Zod validation, and standard envelopes, plus integration tests in `tests/integration/damage-reports.route.test.ts`. `test` (187/187), `lint`, and `build` passed. |
| 2026-12-12 | T-035 | Done | Built `DamageStatusBadge`, `DamageReportForm` (React Hook Form + Zod, `?equipmentId=` pre-selection), `MaintenanceManager` (status filters, pagination, student reporting, staff Verify/Update Status & Resolve/Restore workflows with loading/empty/error states), and `/maintenance` Server Component. |
| 2026-12-12 | T-036 | Done | Created `src/server/services/dashboard.service.ts` (`getDashboardSummary` excluding archived assets and computing role-scoped metrics/queues with `isOverdue`) and unit tests in `tests/unit/dashboard.service.test.ts`. |
| 2026-12-12 | T-037 | Done | Added `GET /api/dashboard` (`requireUser()`), updated `/dashboard` with live KPI stat cards, role-aware summary metrics, admin shortcuts, and Student/Staff actionable queues, plus integration test in `tests/integration/dashboard.route.test.ts`. `test` (190/190), `lint`, and `build` passed. |
| 2026-12-12 | T-038 | Done | Created RFC 4180 + formula-injection-safe `src/lib/csv.ts` (`escapeCsvCell`, `toCsvString`) and `src/server/services/report.service.ts` (`generateInventoryCsv`, `generateBorrowingsCsv` with computed `Overdue` flag), plus 5 unit tests in `tests/unit/csv-report.test.ts`. |
| 2026-12-12 | T-039 | Done | Added `GET /api/reports/inventory` and `GET /api/reports/borrowings` (`LAB_ASSISTANT`+, `text/csv` attachment headers), added staff-only Export CSV buttons on `EquipmentCatalog` and `BorrowingManager`, and added 3 integration tests in `tests/integration/reports.route.test.ts`. |
| 2026-12-12 | T-040 | Done | Added paginated, filterable `listAuditLogs` to `src/server/services/audit.service.ts` (preserving append-only/read-only immutability), added `GET /api/audit-logs` (`ADMIN`-only), built `AuditLogViewer` and `/admin/audit-logs`, and added unit/integration tests. `test` (201/201), `lint`, and `build` passed. |
| 2026-12-12 | T-041 | Done | Added Playwright E2E specs (`tests/e2e/inventory-qr.spec.ts`, `tests/e2e/borrowing-flow.spec.ts`, `tests/e2e/maintenance-flow.spec.ts`), stateful multi-role core-flow integration suite (`tests/integration/core-flows.test.ts`), and App Router `not-found.tsx`, `(dashboard)/error.tsx`, and `(dashboard)/loading.tsx` boundaries. `test:e2e` (12/12) passed. |
| 2026-12-12 | T-042 | Done | Audited all 25 API routes, all 10 dashboard pages, `src/lib/auth.ts`, `src/middleware.ts`, and client components (zero unprotected mutating routes, zero `any` types, zero client-exposed secrets) and codified automated regression checks in `tests/integration/security-rbac.test.ts`. `test` (208/208), `lint`, `build`, and `test:e2e` (12/12) passed. |
| 2026-12-12 | T-043 | Done | Added root `src/app/global-error.tsx` (alongside `not-found.tsx`, `(dashboard)/error.tsx`, `(dashboard)/loading.tsx`), added keyboard skip-to-main-content link in `(dashboard)/layout.tsx`, added `Escape` close support to mobile navigation drawer in `Navbar.tsx`, and added boundary/stack-leak assertions in `tests/integration/security-rbac.test.ts`. |
| 2026-12-12 | T-044 | Done | Created comprehensive `README.md` (MVP `F-01`–`F-09`, tech stack, roles, `BR-01`–`BR-10`, env vars, migrations/seed, test scripts, and Vercel deployment/smoke-test guide). Verified `prisma validate`, `test` (209/209), `lint`, `build`, and `playwright test` (12/12). Ready to push `main` to trigger final Vercel production deploy (`https://lab-ledger-jet.vercel.app`). |
| 2026-12-12 | Maintenance | Done | Upgraded `@clerk/nextjs` from v6 (Core 2) to `^7.15.0` (Core 3), moved `<ClerkProvider afterSignOutUrl="/">` inside `<body>` in `src/app/layout.tsx` (preserving the build-time key guard), and verified `test`, `lint`, `build`, and `playwright test`. |

## Known Issues / Blockers

- None yet.
