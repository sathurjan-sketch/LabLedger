# PROJECT.md

## 1. Overview

- **Project name:** LabLedger
- **One-line description:** A web application for university engineering laboratories to track individual equipment, QR codes, borrowing workflows, maintenance, and audit logs.
- **Problem it solves:** University engineering labs manage hundreds of individual tools and electronic instruments manually, making it hard to know who borrowed an item, when it is due back, which items are damaged or under repair, and who changed records.
- **Target users:** University engineering students, lab assistants, and laboratory administrators.

## 2. User Roles

> **Hierarchy:** `ADMIN` inherits all `LAB_ASSISTANT` permissions, and `LAB_ASSISTANT` inherits all `STUDENT` permissions. New sign-ups default to `STUDENT`.

| Role | Description | Can do | Cannot do |
|------|-------------|--------|-----------|
| **Student** | Registered student borrowing lab equipment (default role on sign-up) | Search/view equipment & status, open item pages via phone camera QR scan, request to borrow 1 available item (up to 7 days), cancel own pending request, view own active/overdue loans & history, submit damage reports, edit own profile | Approve/reject requests, issue/return items, add/edit/delete equipment, verify damage reports, view all users' loans, export CSVs, manage users/categories/locations, view audit logs |
| **Lab Assistant** | Staff managing daily lab operations and maintenance | Everything a Student can do, plus: approve/reject borrow requests, issue approved items, accept returns & inspect condition, add/edit equipment, generate/print QR codes, update item status (`AVAILABLE`, `BORROWED`, `DAMAGED`, `IN_MAINTENANCE`), verify damage reports & log repairs, view all active/overdue loans, export inventory & borrowing CSVs | Change user roles, deactivate/reactivate accounts, archive/delete equipment, manage categories/lab locations, view audit logs |
| **Admin** | Laboratory administrator with full system control | Everything a Lab Assistant can do, plus: view all users, assign/change user roles, deactivate/reactivate user accounts, archive/delete equipment, manage categories and lab locations, view system audit logs | Bypass system audit logging or borrow unavailable/archived items |

## 3. Core Features (MVP)

| ID | Feature | Description | Priority |
|----|---------|-------------|----------|
| F-01 | Authentication & Role Access | Clerk sign-up (defaults to `STUDENT`), sign-in/out, password reset, profile view/edit, deactivated account blocking, and server-side RBAC | Must |
| F-02 | Categories & Lab Locations | Admins can create, edit, and list equipment categories (e.g., Oscilloscopes, Microcontrollers) and lab locations (e.g., Lab A, Bench 3) | Must |
| F-03 | Individual Equipment Inventory | Add, edit, search, filter (by status/category/location), view details, and archive/delete individual equipment units with unique asset codes | Must |
| F-04 | Unique QR Code System | Auto-generate a unique QR code per equipment unit linking to its detail URL (`/equipment/[id]`), viewable and printable by Lab Assistants/Admins | Must |
| F-05 | Borrowing & Return Workflow | Students request 1 available item with a return date (1–7 days ahead) or cancel pending requests; Lab Assistants approve/reject, issue items, and record returns; overdue loans flagged automatically | Must |
| F-06 | Damage Reporting & Maintenance | Students/staff report damaged equipment; Lab Assistants verify reports, update status (`DAMAGED` / `IN_MAINTENANCE`), log repair notes, and restore items to `AVAILABLE` | Must |
| F-07 | Summary Dashboard | Role-aware dashboard showing counts for Total Assets, Available, Borrowed, Damaged/In Maintenance, and Overdue Loans, plus quick action lists | Must |
| F-08 | CSV Reports Export | Lab Assistants and Admins can download CSV exports of the current equipment inventory and full borrowing history | Must |
| F-09 | Audit Logs | Automatic immutable log of critical actions (equipment changes, status updates, borrow approvals/issues/returns, damage verification, role/account changes) viewable by Admins | Must |

## 4. Out of Scope (NOT in v1)

The AI must NOT build these unless this section is changed by the project owner.

- Bulk/consumable item quantity tracking (e.g., counting loose resistors without individual asset records)
- Multi-item cart borrowing (each request covers exactly 1 individual item in v1)
- In-app camera QR code scanner (users scan printed QR codes using their phone's native camera)
- Automated email, SMS, or push notifications for due dates or overdue items
- Admin-configurable borrowing limits (maximum loan duration is fixed at 7 days in v1)
- Monthly usage analytics charts or predictive shortage forecasting

## 5. Main User Flows

**Flow 1: QR Scan & Borrow Request (Student)**
1. Student scans an equipment QR sticker using their phone camera, opening `/equipment/[id]`.
2. System displays item details, current status (`AVAILABLE`), category, and location.
3. Student clicks "Request to Borrow", selects a return date within 7 days, enters an optional purpose, and submits.
4. System creates a `PENDING` borrow request and records an audit log entry.

**Flow 2: Approval, Issue & Return (Lab Assistant)**
1. Lab Assistant opens Pending Requests and approves the Student's request (or rejects with a reason).
2. When the Student picks up the item at the lab desk, the Lab Assistant marks the request as `ISSUED`; the system updates the equipment status to `BORROWED` and logs the action.
3. If the current date passes `dueDate` while still `ISSUED`, the system displays the loan as `OVERDUE`.
4. When returned, the Lab Assistant inspects the item and completes the return (`GOOD` → item becomes `AVAILABLE`; `DAMAGED` → item becomes `DAMAGED` and opens a damage record).

**Flow 3: Damage Report & Repair Verification (Student & Lab Assistant)**
1. Student or Lab Assistant submits a damage report describing the fault on an equipment item.
2. If submitted by a Student, the report enters `PENDING_VERIFICATION` without changing item status yet.
3. Lab Assistant reviews the report, verifies the damage, sets equipment status to `DAMAGED` or `IN_MAINTENANCE`, logs repair notes, and sets status back to `AVAILABLE` once repaired.

**Flow 4: Inventory & QR Label Setup (Lab Assistant / Admin)**
1. Lab Assistant adds a new individual equipment item (name, asset tag, serial number, category, location, condition notes).
2. System saves the item as `AVAILABLE`, generates its unique QR code pointing to `/equipment/[id]`, and logs the creation.
3. Lab Assistant opens the print view to print the QR label.

## 6. Data Entities (high level)

| Entity | Purpose | Key fields | Relations |
|--------|---------|------------|-----------|
| `User` | App user synced with Clerk | `id`, `clerkId`, `email`, `name`, `role`, `isActive`, `createdAt`, `updatedAt` | Has many `BorrowRequest`, `DamageReport`, `AuditLog` |
| `Category` | Equipment grouping | `id`, `name`, `description`, `createdAt`, `updatedAt` | Has many `Equipment` |
| `Location` | Lab room or storage shelf | `id`, `name`, `building`, `room`, `createdAt`, `updatedAt` | Has many `Equipment` |
| `Equipment` | Individual trackable lab asset | `id`, `assetCode` (unique), `name`, `serialNumber`, `description`, `status`, `isArchived`, `categoryId`, `locationId`, `createdAt`, `updatedAt` | Belongs to `Category`, `Location`; has many `BorrowRequest`, `DamageReport` |
| `BorrowRequest` | Single-item loan lifecycle record | `id`, `equipmentId`, `studentId`, `approvedById`, `issuedById`, `returnedToId`, `status`, `purpose`, `dueDate`, `issuedAt`, `returnedAt`, `rejectionReason`, `createdAt`, `updatedAt` | Belongs to `Equipment`, `User` (student & staff) |
| `DamageReport` | Fault report and repair tracking | `id`, `equipmentId`, `reportedById`, `verifiedById`, `description`, `status`, `repairNotes`, `resolvedAt`, `createdAt`, `updatedAt` | Belongs to `Equipment`, `User` |
| `AuditLog` | Immutable security & activity trail | `id`, `actorId`, `action`, `entityType`, `entityId`, `metadata`, `createdAt` | Belongs to `User` (actor) |

> Detailed DB schema lives in `prisma/schema.prisma` and `ARCHITECTURE.md`.

## 7. Business Rules

Rules the system must always enforce (these need tests):

- **BR-01 (Default Role, Initial Admin & Deactivation):** Every newly registered user starts with `isActive = true` and the `STUDENT` role—except on first sign-in, if no `ADMIN` exists yet and the user's verified email matches the server-side `INITIAL_ADMIN_EMAIL` (case-insensitive), they become `ADMIN` and an `AuditLog` entry is recorded. Deactivated users (`isActive = false`) cannot access protected pages or APIs.
- **BR-02 (Availability Guard):** An equipment item can only be requested, approved, or issued if `status === "AVAILABLE"` and `isArchived === false`.
- **BR-03 (Single Active Loan per Item):** Only one `APPROVED` or `ISSUED` borrow request may exist for a given equipment item at any time; approval and issue actions run inside a database transaction to prevent concurrent double-approvals.
- **BR-04 (7-Day Max Loan Window):** When creating a borrow request, `dueDate` must be in the future and no more than 7 calendar days from the request date.
- **BR-05 (Request Ownership, Duplicate Guard & Cancellation):** A Student cannot submit a new `PENDING` request for an item if they already have a `PENDING` request for that same item. Only the Student who created a `PENDING` borrow request can cancel it; requests already `APPROVED` or `ISSUED` cannot be cancelled by a Student.
- **BR-06 (Automatic Status Transitions & Overdue):** Issuing an `APPROVED` request sets equipment status to `BORROWED`; completing a return sets equipment status to `AVAILABLE` (if condition is good) or `DAMAGED` (if returned damaged). An `ISSUED` loan whose `dueDate` has passed is dynamically flagged as `OVERDUE`.
- **BR-07 (Damage Verification Gate):** A damage report submitted by a `STUDENT` starts as `PENDING_VERIFICATION` and does not change equipment status until verified by a `LAB_ASSISTANT` or `ADMIN`.
- **BR-08 (Archive, Restore & Delete Protection):** Only `ADMIN` users can archive, restore, or delete equipment. Equipment with an active (`ISSUED`) loan cannot be archived. Archived items (`isArchived = true`) are hidden from active lists and cannot be borrowed, retain all history and audit logs, and can be restored (`isArchived = false`). Equipment can only be hard-deleted if it has zero borrow requests and zero damage reports; otherwise it can only be archived. Categories and locations cannot be deleted while referenced by any equipment.
- **BR-09 (Mandatory Audit Trail):** Creating/updating/archiving/restoring/deleting equipment, initial admin bootstrap, changing user roles/active status, approving/rejecting/issuing/returning loans, and verifying/resolving damage reports must write an `AuditLog` record in the same transaction.
- **BR-10 (Self-Lockout Prevention):** An `ADMIN` cannot deactivate or change the role of their own account.

## 8. Non-Functional Requirements

- **Security:** All input validated server-side with Zod; Clerk authentication and role/active-status authorization enforced in every Route Handler/Server Action; no secrets in client code; audit logs cannot be edited or deleted via API.
- **Performance:** Standard dashboard and inventory pages load under 2 seconds on a normal connection; equipment search and status filters use indexed database columns.
- **Accessibility:** Keyboard-navigable forms, dialogs, and tables; visible focus states; properly labelled form inputs and status badges (never relying on color alone).
- **Responsive:** Mobile-first design so Students and Lab Assistants can view QR-scanned equipment pages and manage requests seamlessly on phones as well as lab desktops.

## 9. Success Criteria

The MVP is done when:
- [ ] All "Must" features (`F-01` through `F-09`) work end-to-end across `STUDENT`, `LAB_ASSISTANT`, and `ADMIN` roles
- [ ] All business rules (`BR-01` through `BR-09`) have passing Vitest unit/integration tests
- [ ] Core flows (sign-in, equipment creation + QR view, borrow request → approve → issue → return, damage report → verify) pass Playwright e2e tests
- [ ] Deployed on Vercel with production PostgreSQL database, Clerk auth, and environment variables configured

## 10. Open Questions

None at this stage (all v1 scope questions resolved; subject to Gap Audit review).
