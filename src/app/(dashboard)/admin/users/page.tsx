import { redirect } from "next/navigation";
import {
  UserRoleTable,
  type AdminUserRow,
} from "@/components/features/admin/UserRoleTable";
import { requireRole } from "@/lib/auth";
import { ForbiddenError, UnauthorizedError } from "@/lib/errors";
import { listUsers } from "@/server/services/user.service";

export const dynamic = "force-dynamic";

export default async function AdminUsersPage() {
  let admin;
  try {
    admin = await requireRole("ADMIN");
  } catch (error: unknown) {
    if (error instanceof UnauthorizedError) {
      redirect("/sign-in");
    }
    if (error instanceof ForbiddenError) {
      redirect("/dashboard");
    }
    throw error;
  }

  const users = await listUsers();
  const serializedUsers: AdminUserRow[] = users.map((user) => ({
    id: user.id,
    email: user.email,
    name: user.name,
    role: user.role,
    isActive: user.isActive,
    createdAt: user.createdAt.toISOString(),
  }));

  return (
    <div className="mx-auto max-w-6xl space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-slate-900">
          User Management
        </h1>
        <p className="mt-1 text-sm text-slate-600">
          Assign roles and manage account access across university students, lab
          assistants, and administrators.
        </p>
      </div>

      <UserRoleTable
        initialUsers={serializedUsers}
        currentUserId={admin.id}
      />
    </div>
  );
}
