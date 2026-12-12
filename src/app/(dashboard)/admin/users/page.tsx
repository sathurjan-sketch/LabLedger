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
    <div className="mx-auto max-w-[1440px] space-y-5">
      <div className="border-b border-[#E1E6ED] pb-4">
        <h1 className="text-xl font-semibold tracking-tight text-[#172335]">
          Users &amp; Access Control
        </h1>
        <p className="mt-0.5 text-xs text-[#64748B]">
          Assign roles and manage account activation across students, lab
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
