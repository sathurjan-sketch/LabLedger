# ARCHITECTURE.md

> This file is the technical source of truth. The stack and structure below are **fixed**. Do not change them without explicit approval from the project owner.

## 1. Tech Stack

| Layer | Technology |
|-------|-----------|
| Language | TypeScript (strict mode) |
| Frontend | Next.js (App Router) + React |
| Styling | Tailwind CSS + shadcn/ui |
| Backend | Node.js via Next.js Route Handlers |
| Database | PostgreSQL |
| ORM | Prisma |
| Authentication | Clerk |
| Validation | Zod |
| Forms | React Hook Form (with Zod resolver) |
| QR Generation | `qrcode` (`@types/qrcode` in devDependencies) |
| Testing | Vitest (unit/integration) + Playwright (e2e) |
| Deployment | Vercel |

## 2. Folder Structure

```text
.
├── prisma/
│   ├── schema.prisma
│   ├── migrations/
│   └── seed.ts
├── src/
│   ├── app/
│   │   ├── (marketing)/
│   │   │   └── page.tsx                          # Public landing page
│   │   ├── (auth)/
│   │   │   ├── sign-in/[[...sign-in]]/page.tsx   # Clerk sign-in
│   │   │   └── sign-up/[[...sign-up]]/page.tsx   # Clerk sign-up
│   │   ├── (dashboard)/
│   │   │   ├── layout.tsx                        # Protected shell (sidebar, navbar, active check)
│   │   │   ├── dashboard/page.tsx                # Role-aware KPIs & quick action queues
│   │   │   ├── equipment/
│   │   │   │   ├── page.tsx                      # Inventory list, search, filters, inline create modal, CSV export
│   │   │   │   └── [id]/
│   │   │   │       ├── page.tsx                  # Item details, QR code, borrow/damage actions
│   │   │   │       └── print/page.tsx            # Print-only QR label layout
│   │   │   ├── borrowings/page.tsx               # My loans (Student) / All loans & approvals (Staff)
│   │   │   ├── maintenance/page.tsx              # Damage reports, verification & repair logs
│   │   │   ├── profile/page.tsx                  # View/edit own profile
│   │   │   └── admin/
│   │   │       ├── users/page.tsx                # User list, role assignment, activate/deactivate
│   │   │       ├── taxonomy/page.tsx             # Categories & lab locations CRUD
│   │   │       └── audit-logs/page.tsx           # Immutable system audit logs
│   │   ├── api/
│   │   │   ├── health/route.ts                   # Public health check
│   │   │   ├── users/
│   │   │   │   ├── route.ts                      # GET all users (Admin)
│   │   │   │   ├── me/route.ts                   # GET/PATCH current user profile
│   │   │   │   └── [id]/route.ts                 # PATCH role / isActive (Admin)
│   │   │   ├── categories/
│   │   │   │   ├── route.ts                      # GET list, POST create (Admin)
│   │   │   │   └── [id]/route.ts                 # PATCH, DELETE (Admin)
│   │   │   ├── locations/
│   │   │   │   ├── route.ts                      # GET list, POST create (Admin)
│   │   │   │   └── [id]/route.ts                 # PATCH, DELETE (Admin)
│   │   │   ├── equipment/
│   │   │   │   ├── route.ts                      # GET search/filter, POST create (Staff)
│   │   │   │   └── [id]/
│   │   │   │       ├── route.ts                  # GET detail, PATCH edit, DELETE hard-delete (Admin)
│   │   │   │       ├── archive/route.ts          # POST archive or restore (Admin)
│   │   │   │       └── qr/route.ts               # GET on-demand QR code (SVG/PNG data URL)
│   │   │   ├── borrowings/
│   │   │   │   ├── route.ts                      # GET list, POST create borrow request (Student+)
│   │   │   │   └── [id]/
│   │   │   │       ├── cancel/route.ts           # POST cancel own pending request (Student+)
│   │   │   │       ├── approve/route.ts          # POST approve request (Staff)
│   │   │   │       ├── reject/route.ts           # POST reject request (Staff)
│   │   │   │       ├── issue/route.ts            # POST issue item -> BORROWED (Staff)
│   │   │   │       └── return/route.ts           # POST record return -> AVAILABLE/DAMAGED (Staff)
│   │   │   ├── damage-reports/
│   │   │   │   ├── route.ts                      # GET list, POST submit report (Student+)
│   │   │   │   └── [id]/
│   │   │   │       ├── verify/route.ts           # POST verify damage & set item status (Staff)
│   │   │   │       └── resolve/route.ts          # POST log repair & set AVAILABLE (Staff)
│   │   │   ├── dashboard/route.ts                # GET summary counts & queues
│   │   │   ├── reports/
│   │   │   │   ├── inventory/route.ts            # GET inventory CSV download (Staff)
│   │   │   │   ├── borrowings/route.ts           # GET borrowing history CSV download (Staff)
│   │   │   │   └── audit-logs/route.ts           # GET audit log CSV download (Admin)
│   │   │   ├── demo/
│   │   │   │   └── reset/route.ts                # POST demo dataset reset (Admin, gated by ENABLE_DEMO_MODE)
│   │   │   └── audit-logs/route.ts               # GET paginated audit logs (Admin)
│   │   ├── layout.tsx
│   │   ├── icon.svg                              # Vector favicon
│   │   ├── apple-icon.tsx                        # Generated Apple touch icon
│   │   ├── not-found.tsx                         # App 404 boundary
│   │   ├── global-error.tsx                      # Global error boundary
│   │   └── globals.css
│   ├── components/
│   │   ├── ui/                                   # shadcn/ui components
│   │   └── features/
│   │       ├── auth/                             # AuthRedirectGuard, DemoCredentialsPanel
│   │       ├── layout/                           # BrandLogo, Sidebar, Navbar, AccountMenu, ClerkBridge, ClerkRuntime, RoleBadge, EmptyState, DashboardPrefetcher
│   │       ├── dashboard/                        # CategoryAvailabilityCard, NeedsAttentionTable, RecentActivityPanel, RecentlyAddedAssetsCard
│   │       ├── equipment/                        # EquipmentCatalog, EquipmentForm, EquipmentQrCard, EquipmentDetailActions, EquipmentStatusBadge
│   │       ├── borrowings/                       # BorrowingManager, BorrowRequestForm, BorrowStatusBadge
│   │       ├── maintenance/                      # MaintenanceManager, DamageReportForm, DamageStatusBadge
│   │       ├── profile/                          # ProfileForm
│   │       └── admin/                            # UserRoleTable, TaxonomyManager, AuditLogViewer
│   ├── server/
│   │   └── services/
│   │       ├── user.service.ts                   # Clerk sync, initial admin bootstrap, RBAC updates
│   │       ├── taxonomy.service.ts               # Categories & locations CRUD + delete guards
│   │       ├── equipment.service.ts              # Equipment CRUD, search, archive/restore, hard-delete
│   │       ├── borrowing.service.ts              # Request, cancel, approve, reject, issue, return
│   │       ├── maintenance.service.ts            # Damage reports, verification, repair resolution
│   │       ├── dashboard.service.ts              # Role-aware aggregate counts, breakdown & activity
│   │       ├── report.service.ts                 # CSV builders with formula-injection sanitization
│   │       ├── audit.service.ts                  # Transactional audit log writer & query service
│   │       ├── demo-reset.service.ts             # Runtime demo reset wrapper
│   │       └── demo-seed-core.ts                 # Deterministic demo dataset & seed helpers
│   ├── lib/
│   │   ├── db.ts                                 # Prisma client singleton
│   │   ├── auth.ts                               # getCurrentUser(), requireUser(), requireRole()
│   │   ├── auth-redirect.ts                      # Safe internal post-auth redirect resolver
│   │   ├── demo-guards.ts                        # Demo/owner protection rules
│   │   ├── env.ts                                # Zod-validated runtime env config (Phase B)
│   │   ├── logger.ts                             # Structured JSON logger with redaction (Phase B)
│   │   ├── request.ts                            # Bounded JSON parser, ID & origin helpers (Phase B)
│   │   ├── prisma-errors.ts                      # Prisma error code mapping helper (Phase C)
│   │   ├── qr.ts                                 # On-demand QR generation from NEXT_PUBLIC_APP_URL
│   │   ├── errors.ts                             # AppError, ValidationError, ForbiddenError, NotFoundError, ConflictError
│   │   ├── api-response.ts                       # ok(), created(), handleApiError()
│   │   ├── csv.ts                                # CSV escaping & formula neutralization utility
│   │   ├── utils.ts                              # General helpers (isOverdue, date formatting)
│   │   └── validations/
│   │       ├── user.schema.ts
│   │       ├── taxonomy.schema.ts
│   │       ├── equipment.schema.ts
│   │       ├── borrowing.schema.ts
│   │       └── maintenance.schema.ts
│   └── middleware.ts                             # Clerk route protection, request-id & CSP headers
├── tests/
│   ├── unit/                                     # Vitest service, rule & validation tests
│   ├── integration/                              # Vitest API route handler tests
│   └── e2e/                                      # Playwright end-to-end flow tests
├── .github/
│   ├── workflows/ci.yml                          # PR/main lint, typecheck, test, build & audit CI
│   └── dependabot.yml                            # Weekly dependency updates
├── .env.example
├── PROJECT.md
├── ARCHITECTURE.md
├── ARCHITECTURE_DESIGN.md
├── DATABASE_DESIGN.md
└── TASKS.md
```

## 3. Layering Rules

```text
UI Component  →  Route Handler / Server Action  →  Service  →  Prisma (db)
```

- **UI components** only render and collect input. No business logic, no direct Prisma calls.
- **Route Handlers** do 4 things only: authenticate & authorize (`requireUser` / `requireRole`) → validate (`Zod.safeParse`) → call a service → return a standard response (`ok` / `created` / `handleApiError`).
- **Services** (`src/server/services`) contain all business logic and rules (`BR-01` through `BR-10`). Multi-step mutations and `AuditLog` writes run inside `db.$transaction(...)`.
- **Prisma** is accessed only from services via `src/lib/db.ts`.

## 4. Authentication & Authorization (Clerk)

- `middleware.ts` protects all `(dashboard)` pages and `/api/*` routes except `/` (marketing), `/sign-in`, `/sign-up`, and `/api/health`.
- Every protected Route Handler and Server Component calls `requireUser()` (or `requireRole(minRole)`).
- `requireUser()` syncs the Clerk user to the `User` table on first sign-in (`clerkId`, `email`, `name`) and checks `user.isActive === true`. If `isActive === false`, it throws `ForbiddenError("Your account has been deactivated.")`.
- **Initial Admin Bootstrap (`BR-01`):** Inside `user.service.ts`, when creating a new `User` row, if `process.env.INITIAL_ADMIN_EMAIL` is set, matches the user's verified Clerk email (trimmed, case-insensitive), and no existing user has `role === "ADMIN"`, the new user is created with `role = "ADMIN"` and an `AuditLog` entry (`ACTION: BOOTSTRAP_ADMIN`) is written in the same transaction.
- **Role Hierarchy:** `STUDENT` (level 1) < `LAB_ASSISTANT` (level 2) < `ADMIN` (level 3). `requireRole("LAB_ASSISTANT")` allows both `LAB_ASSISTANT` and `ADMIN`.

## 5. Validation (Zod)

- Stored in `src/lib/validations/` and shared between React Hook Form (client) and Route Handlers (server).
- Key schemas and constraints:
  - `user.schema.ts`: `updateProfileSchema` (`name` 2–100 chars); `updateUserAdminSchema` (`role` optional enum, `isActive` optional boolean).
  - `taxonomy.schema.ts`: `categorySchema` (`name` 2–80 chars, `description` optional max 300 chars); `locationSchema` (`name` 2–80 chars, `building` optional max 80 chars, `room` optional max 40 chars).
  - `equipment.schema.ts`: `createEquipmentSchema` (`assetCode` trimmed uppercase string 2–50 chars, `name` 2–120 chars, `serialNumber` optional max 100 chars, `description` optional max 1000 chars, `categoryId` cuid, `locationId` cuid); `updateEquipmentSchema` (partial fields + `status` limited to `AVAILABLE | DAMAGED | IN_MAINTENANCE`); `archiveEquipmentSchema` (`isArchived` boolean).
  - `borrowing.schema.ts`: `createBorrowSchema` (`equipmentId` cuid, `dueDate` ISO datetime strictly after now and `<= now + 7 days`, `purpose` optional max 500 chars); `rejectBorrowSchema` (`rejectionReason` 2–500 chars); `returnBorrowSchema` (`condition` `"GOOD" | "DAMAGED"`, `notes` optional max 500 chars, required when `condition === "DAMAGED"`).
  - `maintenance.schema.ts`: `createDamageReportSchema` (`equipmentId` cuid, `description` 5–1000 chars); `verifyDamageReportSchema` (`targetStatus` `"DAMAGED" | "IN_MAINTENANCE"`, `repairNotes` optional max 1000 chars); `resolveDamageReportSchema` (`repairNotes` 2–1000 chars).

## 6. API Conventions & Endpoint Map

### Standard Response Shape

```ts
// Success (200 / 201)
{ "data": <payload> }

// Error (400 / 401 / 403 / 404 / 409 / 500)
{ "error": { "code": "ERROR_CODE", "message": "Human readable message", "details": {} } }
```

- **Status Codes:** `200` OK, `201` Created, `400` Validation error, `401` Unauthenticated, `403` Forbidden / inactive account, `404` Not found, `409` Business rule conflict, `500` Unexpected server error.
- Never return raw Prisma errors or stack traces to the client.

### API Route Map

| Method | Endpoint | Min Role | Purpose |
| --- | --- | --- | --- |
| `GET` | `/api/health` | Public | Health check |
| `GET` / `PATCH` | `/api/users/me` | `STUDENT` | Get or update own profile name |
| `GET` | `/api/users` | `ADMIN` | List all users with search/role filters |
| `PATCH` | `/api/users/[id]` | `ADMIN` | Change role or activate/deactivate user (`BR-10`) |
| `GET` | `/api/categories` | `STUDENT` | List equipment categories |
| `POST` | `/api/categories` | `ADMIN` | Create category |
| `PATCH` / `DELETE` | `/api/categories/[id]` | `ADMIN` | Update or delete unused category (`BR-08`) |
| `GET` | `/api/locations` | `STUDENT` | List lab locations |
| `POST` | `/api/locations` | `ADMIN` | Create lab location |
| `PATCH` / `DELETE` | `/api/locations/[id]` | `ADMIN` | Update or delete unused location (`BR-08`) |
| `GET` | `/api/equipment` | `STUDENT` | Search/filter equipment (excludes archived unless requested by Staff) |
| `POST` | `/api/equipment` | `LAB_ASSISTANT` | Create individual equipment item |
| `GET` | `/api/equipment/[id]` | `STUDENT` | Get equipment details, active loan summary & damage history |
| `PATCH` | `/api/equipment/[id]` | `LAB_ASSISTANT` | Edit equipment details or status (`AVAILABLE`, `DAMAGED`, `IN_MAINTENANCE`) |
| `DELETE` | `/api/equipment/[id]` | `ADMIN` | Hard-delete equipment with zero borrow/damage history (`BR-08`) |
| `POST` | `/api/equipment/[id]/archive` | `ADMIN` | Archive (`isArchived: true`) or restore (`isArchived: false`) item (`BR-08`) |
| `GET` | `/api/equipment/[id]/qr` | `STUDENT` | Generate QR code on demand for `${NEXT_PUBLIC_APP_URL}/equipment/${id}` |
| `GET` | `/api/borrowings` | `STUDENT` | Student: own loans/requests; Staff: all loans/requests with status/overdue filter |
| `POST` | `/api/borrowings` | `STUDENT` | Create 1-item borrow request within 7 days (`BR-02`, `BR-04`, `BR-05`) |
| `POST` | `/api/borrowings/[id]/cancel` | `STUDENT` | Cancel own `PENDING` request (`BR-05`) |
| `POST` | `/api/borrowings/[id]/approve` | `LAB_ASSISTANT` | Approve `PENDING` request (`BR-02`, `BR-03`) |
| `POST` | `/api/borrowings/[id]/reject` | `LAB_ASSISTANT` | Reject `PENDING` request with reason |
| `POST` | `/api/borrowings/[id]/issue` | `LAB_ASSISTANT` | Issue `APPROVED` item and set item status to `BORROWED` (`BR-06`) |
| `POST` | `/api/borrowings/[id]/return` | `LAB_ASSISTANT` | Return `ISSUED` item (`GOOD` → `AVAILABLE`, `DAMAGED` → `DAMAGED` + report) (`BR-06`) |
| `GET` | `/api/damage-reports` | `STUDENT` | Student: own reports; Staff: all damage reports |
| `POST` | `/api/damage-reports` | `STUDENT` | Report damaged equipment (`PENDING_VERIFICATION` for Student) (`BR-07`) |
| `POST` | `/api/damage-reports/[id]/verify` | `LAB_ASSISTANT` | Verify report and set item to `DAMAGED` or `IN_MAINTENANCE` (`BR-07`) |
| `POST` | `/api/damage-reports/[id]/resolve` | `LAB_ASSISTANT` | Log repair notes and set item back to `AVAILABLE` |
| `GET` | `/api/dashboard` | `STUDENT` | Role-aware dashboard counts (Total, Available, Borrowed, Damaged/Maintenance, Overdue) |
| `GET` | `/api/reports/inventory` | `LAB_ASSISTANT` | Download sanitized inventory CSV |
| `GET` | `/api/reports/borrowings` | `LAB_ASSISTANT` | Download sanitized borrowing history CSV |
| `GET` | `/api/audit-logs` | `ADMIN` | Paginated audit logs with entity/actor filters |

## 7. Database Conventions & Schema (`prisma/schema.prisma`)

- Models use `PascalCase` singular; fields use `camelCase`.
- Every model includes `id` (`cuid`) and `createdAt` (`updatedAt` on all mutable tables; `AuditLog` is append-only).
- All schema changes run through `npx prisma migrate dev --name <description>`.

```prisma
generator client {
  provider = "prisma-client-js"
}

datasource db {
  provider = "postgresql"
  url      = env("DATABASE_URL")
}

enum Role {
  STUDENT
  LAB_ASSISTANT
  ADMIN
}

enum EquipmentStatus {
  AVAILABLE
  BORROWED
  DAMAGED
  IN_MAINTENANCE
}

enum BorrowStatus {
  PENDING
  APPROVED
  REJECTED
  CANCELLED
  ISSUED
  RETURNED
}

enum ReturnCondition {
  GOOD
  DAMAGED
}

enum DamageStatus {
  PENDING_VERIFICATION
  VERIFIED
  IN_REPAIR
  RESOLVED
}

model User {
  id        String   @id @default(cuid())
  clerkId   String   @unique
  email     String   @unique
  name      String
  role      Role     @default(STUDENT)
  isActive  Boolean  @default(true)
  createdAt DateTime @default(now())
  updatedAt DateTime @updatedAt

  borrowRequests   BorrowRequest[] @relation("StudentBorrowings")
  approvedRequests BorrowRequest[] @relation("ApprovedByStaff")
  issuedRequests   BorrowRequest[] @relation("IssuedByStaff")
  returnedRequests BorrowRequest[] @relation("ReturnedToStaff")
  damageReports    DamageReport[]  @relation("ReportedByUser")
  verifiedReports  DamageReport[]  @relation("VerifiedByStaff")
  auditLogs        AuditLog[]      @relation("AuditActor")

  @@index([role])
  @@index([isActive])
}

model Category {
  id          String      @id @default(cuid())
  name        String      @unique
  description String?
  createdAt   DateTime    @default(now())
  updatedAt   DateTime    @updatedAt
  equipment   Equipment[]
}

model Location {
  id          String      @id @default(cuid())
  name        String      @unique
  building    String?
  room        String?
  createdAt   DateTime    @default(now())
  updatedAt   DateTime    @updatedAt
  equipment   Equipment[]
}

model Equipment {
  id           String          @id @default(cuid())
  assetCode    String          @unique
  name         String
  serialNumber String?
  description  String?
  status       EquipmentStatus @default(AVAILABLE)
  isArchived   Boolean         @default(false)
  categoryId   String
  locationId   String
  createdAt    DateTime        @default(now())
  updatedAt    DateTime        @updatedAt

  category       Category        @relation(fields: [categoryId], references: [id], onDelete: Restrict)
  location       Location        @relation(fields: [locationId], references: [id], onDelete: Restrict)
  borrowRequests BorrowRequest[]
  damageReports  DamageReport[]

  @@index([status, isArchived])
  @@index([categoryId])
  @@index([locationId])
  @@index([name])
}

model BorrowRequest {
  id              String           @id @default(cuid())
  equipmentId     String
  studentId       String
  approvedById    String?
  issuedById      String?
  returnedToId    String?
  status          BorrowStatus     @default(PENDING)
  purpose         String?
  dueDate         DateTime
  issuedAt        DateTime?
  returnedAt      DateTime?
  returnCondition ReturnCondition?
  returnNotes     String?
  rejectionReason String?
  createdAt       DateTime         @default(now())
  updatedAt       DateTime         @updatedAt

  equipment  Equipment @relation(fields: [equipmentId], references: [id], onDelete: Restrict)
  student    User      @relation("StudentBorrowings", fields: [studentId], references: [id], onDelete: Restrict)
  approvedBy User?     @relation("ApprovedByStaff", fields: [approvedById], references: [id], onDelete: SetNull)
  issuedBy   User?     @relation("IssuedByStaff", fields: [issuedById], references: [id], onDelete: SetNull)
  returnedTo User?     @relation("ReturnedToStaff", fields: [returnedToId], references: [id], onDelete: SetNull)

  @@index([equipmentId, status])
  @@index([studentId, status])
  @@index([status, dueDate])
}

model DamageReport {
  id           String       @id @default(cuid())
  equipmentId  String
  reportedById String
  verifiedById String?
  description  String
  status       DamageStatus @default(PENDING_VERIFICATION)
  repairNotes  String?
  resolvedAt   DateTime?
  createdAt    DateTime     @default(now())
  updatedAt    DateTime     @updatedAt

  equipment  Equipment @relation(fields: [equipmentId], references: [id], onDelete: Restrict)
  reportedBy User      @relation("ReportedByUser", fields: [reportedById], references: [id], onDelete: Restrict)
  verifiedBy User?     @relation("VerifiedByStaff", fields: [verifiedById], references: [id], onDelete: SetNull)

  @@index([equipmentId, status])
  @@index([status])
}

model AuditLog {
  id         String   @id @default(cuid())
  actorId    String
  action     String
  entityType String
  entityId   String
  metadata   Json?
  createdAt  DateTime @default(now())

  actor User @relation("AuditActor", fields: [actorId], references: [id], onDelete: Restrict)

  @@index([entityType, entityId])
  @@index([actorId])
  @@index([createdAt])
}
```

## 8. Frontend, QR & CSV Conventions

- **Server Components First:** Fetch initial list/detail data in Server Components; use `"use client"` only for interactive dialogs, forms, search inputs, and print triggers.
- **UI States:** Every data page must render explicit loading (`loading.tsx` / skeletons), empty (`EmptyState` component), and error (`error.tsx` / inline alert) states.
- **On-Demand QR Codes (`qr.service.ts`):** Build the target URL from `${process.env.NEXT_PUBLIC_APP_URL}/equipment/${equipment.id}` and render SVG/PNG data URLs on demand using `qrcode`. Never save QR image files to disk or cloud storage.
- **CSV Export (`csv.ts` + `report.service.ts`):** Escape double quotes/commas per RFC 4180 and neutralize spreadsheet formula injection by prefixing cells starting with `=`, `+`, `-`, or `@` with `'`.

## 9. Environment Variables

Keep all secrets in `.env.local` (never commit). Maintain `.env.example` with variable names only:

```env
DATABASE_URL=
NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY=
CLERK_SECRET_KEY=
NEXT_PUBLIC_CLERK_SIGN_IN_URL=/sign-in
NEXT_PUBLIC_CLERK_SIGN_UP_URL=/sign-up
NEXT_PUBLIC_APP_URL=http://localhost:3000
INITIAL_ADMIN_EMAIL=
```

- `INITIAL_ADMIN_EMAIL` and `CLERK_SECRET_KEY` are strictly server-side (never prefix with `NEXT_PUBLIC_`).

## 10. Testing Strategy

| Type | Tool | What to test |
| --- | --- | --- |
| Unit | Vitest | All services (`user`, `taxonomy`, `equipment`, `borrowing`, `maintenance`, `qr`, `dashboard`, `report`, `audit`), Zod schemas, `isOverdue`, and `BR-01` through `BR-10` |
| Integration | Vitest | Route Handlers (auth, role checks, validation errors, standard response envelopes) |
| E2E | Playwright | Sign-in, equipment creation + QR view, borrow request → approve → issue → return, damage report → verify → resolve |

- Test commands: `npm run test` (Vitest), `npm run test:e2e` (Playwright).

## 11. Deployment (Vercel)

- Deploy from `main`; preview deployments for feature branches.
- Set all `.env.example` variables in Vercel project settings.
- Build command: `npx prisma generate && npm run build`.
- Apply migrations to production DB with `npx prisma migrate deploy`.

## 12. Architecture Decisions Log

| Date | Decision | Reason |
| --- | --- | --- |
| 2026-12-12 | Initial stack chosen (Next.js App Router, Prisma, PostgreSQL, Clerk, Zod, shadcn/ui, Vitest, Playwright, Vercel) | Strict TypeScript full-stack architecture with strong server-side validation and RBAC |
| 2026-12-12 | Added `qrcode` and `@types/qrcode` | Generate unique QR codes on demand from `NEXT_PUBLIC_APP_URL` + permanent equipment ID without external image storage |
| 2026-12-12 | Added `INITIAL_ADMIN_EMAIL` bootstrap rule | Ensures first admin account is provisioned securely on first sign-in only when no admin exists yet |
| 2026-12-12 | Enforced archive-first vs. conditional hard-delete | Preserves borrow history and audit trails for used equipment while allowing clean hard-delete for unused records |
