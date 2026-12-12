# LabLedger

A full-stack web application for university engineering laboratories to track individual equipment units, print unique QR code labels, manage single-item borrowing & return workflows, track damage reports and repairs, export sanitized CSV reports, and record an immutable audit trail.

- **Production URL:** `https://lab-ledger-jet.vercel.app`
- **Repository:** `https://github.com/sathurjan-sketch/LabLedger`

---

## Core Features (MVP `F-01` – `F-09`)

| ID | Feature | Summary |
|----|---------|---------|
| **F-01** | Authentication & Role Access | Clerk sign-in/sign-up, first-login PostgreSQL user sync, `INITIAL_ADMIN_EMAIL` bootstrap, profile updates (`/profile`), deactivated account blocking, and Admin user role/activation management (`/admin/users`) |
| **F-02** | Categories & Lab Locations | Admin CRUD for equipment categories and lab locations (`/admin/taxonomy`) with reference delete protection |
| **F-03** | Individual Equipment Inventory | Individual asset tracking with unique `assetCode`, search/status/category/location filters, pagination (`/equipment`), detail views (`/equipment/[id]`), and Admin archive/restore/delete |
| **F-04** | Unique QR Code System | On-demand PNG & SVG QR generation (`/api/equipment/[id]/qr`) linking to `/equipment/[id]` plus dedicated printable QR sticker layout (`/equipment/[id]/print`) |
| **F-05** | Borrowing & Return Workflow | 1-item borrow requests (1–7 day window), Student cancellation, Staff approve/reject/issue/return inspection (`/borrowings`), and dynamic `OVERDUE` status flagging |
| **F-06** | Damage Reporting & Maintenance | Student & Staff damage reporting, Staff verification (`DAMAGED` / `IN_MAINTENANCE`), repair resolution restoring `AVAILABLE` (`/maintenance`), and automatic `VERIFIED` damage report creation on damaged returns |
| **F-07** | Role-Aware Summary Dashboard | Live non-archived inventory KPIs, overdue counts, and Student/Staff action queues (`/dashboard` & `/api/dashboard`) |
| **F-08** | Sanitized CSV Reports Export | Staff-only RFC 4180 CSV downloads for inventory (`/api/reports/inventory`) and borrowings (`/api/reports/borrowings`) with spreadsheet formula-injection protection |
| **F-09** | Immutable Audit Logs | Append-only transactional audit trail (`AuditLog`) with Admin-only paginated search & filter viewer (`/admin/audit-logs` & `/api/audit-logs`) |

---

## Tech Stack

- **Framework:** Next.js 15 (App Router) + React 19 + TypeScript (`strict: true`)
- **Styling & UI:** Tailwind CSS + shadcn/ui + Lucide icons
- **Database & ORM:** PostgreSQL + Prisma 6
- **Authentication:** Clerk (`@clerk/nextjs`)
- **Validation & Forms:** Zod + React Hook Form (`@hookform/resolvers`)
- **QR Codes:** `qrcode` (generated on demand, never stored on disk/blob)
- **Testing:** Vitest (unit & integration) + Playwright (Chromium E2E)
- **Deployment:** Vercel

---

## Roles & Enforced Business Rules

Hierarchy: **`ADMIN` > `LAB_ASSISTANT` > `STUDENT`** (new sign-ups default to `STUDENT`).

- **BR-01:** New users default to `STUDENT` with `isActive = true`. On first sign-in, if zero `ADMIN` users exist and the user's verified email matches `INITIAL_ADMIN_EMAIL` (case-insensitive), they are bootstrapped as `ADMIN` with a `BOOTSTRAP_ADMIN` audit log. Deactivated users (`isActive = false`) are blocked across all protected pages and APIs.
- **BR-02:** Equipment can only be requested, approved, or issued when `status === "AVAILABLE"` and `isArchived === false`.
- **BR-03:** Only one `APPROVED` or `ISSUED` borrow request may exist per equipment unit at a time (enforced inside Prisma `$transaction`).
- **BR-04:** Borrow requests must have a `dueDate` in the future and within 7 calendar days.
- **BR-05:** Students cannot submit duplicate active requests for the same item and can only cancel their own `PENDING` requests.
- **BR-06:** Issuing sets equipment to `BORROWED`; returning in `GOOD` condition restores `AVAILABLE`; returning `DAMAGED` sets `DAMAGED` and atomically opens a `VERIFIED` `DamageReport`. `ISSUED` loans past `dueDate` are dynamically flagged `OVERDUE`.
- **BR-07:** Student damage reports start as `PENDING_VERIFICATION` without changing equipment status until verified by a `LAB_ASSISTANT` or `ADMIN`. Resolving restores `AVAILABLE` only when no other open reports remain on that equipment.
- **BR-08:** Only `ADMIN` can archive, restore, or delete equipment. `BORROWED` items cannot be archived. Hard-delete is blocked if any borrow requests or damage reports exist; categories and locations cannot be deleted while referenced by equipment.
- **BR-09:** All critical mutations write an append-only `AuditLog` record inside the same database transaction.
- **BR-10:** Administrators cannot modify their own role or deactivate their own account.

---

## Local Setup

### 1. Prerequisites
- Node.js 20+ and npm
- PostgreSQL database (local or hosted, e.g., Neon)
- Clerk application keys

### 2. Install Dependencies
```bash
npm install
```

### 3. Configure Environment Variables
Copy `.env.example` to `.env.local` and fill in your credentials (never commit `.env.local`):

```env
DATABASE_URL=postgresql://USER:PASSWORD@HOST:5432/DBNAME?sslmode=require
NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY=pk_test_...
CLERK_SECRET_KEY=sk_test_...
NEXT_PUBLIC_CLERK_SIGN_IN_URL=/sign-in
NEXT_PUBLIC_CLERK_SIGN_UP_URL=/sign-up
NEXT_PUBLIC_APP_URL=http://localhost:3000
INITIAL_ADMIN_EMAIL=admin@university.edu
```

### 4. Apply Database Migrations & Optional Seed
Prisma CLI reads `DATABASE_URL` from the environment (or `.env`). With `DATABASE_URL` exported:

```bash
npx prisma generate
npx prisma migrate deploy
npx prisma migrate status
```

To seed sample categories, lab locations, and equipment (idempotent):
```bash
npx tsx prisma/seed.ts
```

### 5. Run Development Server
```bash
npm run dev
```
Open `http://localhost:3000`.

---

## Scripts & Verification

| Command | Description |
|---------|-------------|
| `npm run dev` | Start Next.js development server |
| `npm run build` | Generate Prisma Client and build production bundle (`prisma generate && next build`) |
| `npm run start` | Start production server from `.next` build |
| `npm run lint` | Run ESLint across the project |
| `npm run test` | Run Vitest unit & integration test suites (`tests/unit`, `tests/integration`) |
| `npm run test:e2e` | Run Playwright Chromium E2E test suite (`tests/e2e`) |

---

## Deployment (Vercel)

1. Connect the GitHub repository to Vercel and set all 7 variables from `.env.example` in **Project Settings → Environment Variables** (set `NEXT_PUBLIC_APP_URL` to your live `https://*.vercel.app` domain).
2. Ensure all Prisma migrations are applied against the production PostgreSQL database:
   ```bash
   npx prisma migrate deploy
   npx prisma migrate status
   ```
3. Push to `main` (or run `vercel --prod`). Vercel runs `npm run build` (`prisma generate && next build`).
4. Smoke-check the production deployment:
   - `GET /` returns `200`
   - `GET /api/health` returns `200` with `{"data":{"status":"ok"}}`
   - Signed-out visits to `/dashboard` and `/equipment/[id]` redirect to `/sign-in` preserving `redirect_url`
   - First sign-in with `INITIAL_ADMIN_EMAIL` bootstraps the initial `ADMIN` account and records `BOOTSTRAP_ADMIN` in `/admin/audit-logs`
