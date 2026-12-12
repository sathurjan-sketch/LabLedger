import { redirect } from "next/navigation";
import { CheckCircle2, Mail, Shield, UserCheck } from "lucide-react";
import { RoleBadge } from "@/components/features/layout/RoleBadge";
import { ProfileForm } from "@/components/features/profile/ProfileForm";
import { Badge } from "@/components/ui/badge";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { requireUser } from "@/lib/auth";
import { UnauthorizedError } from "@/lib/errors";

export const dynamic = "force-dynamic";

export default async function ProfilePage() {
  let user;
  try {
    user = await requireUser();
  } catch (error: unknown) {
    if (error instanceof UnauthorizedError) {
      redirect("/sign-in");
    }
    throw error;
  }

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <div className="border-b border-slate-200 pb-4">
        <h1 className="text-xl font-semibold tracking-tight text-slate-900">
          Account Settings
        </h1>
        <p className="mt-0.5 text-xs text-slate-600">
          Review your laboratory credentials, assigned role, and display name.
        </p>
      </div>

      <Card className="bg-white">
        <CardHeader>
          <CardTitle className="text-lg">Account Overview</CardTitle>
          <CardDescription>
            Your role and account status are managed by laboratory
            administrators.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <dl className="grid gap-4 sm:grid-cols-2">
            <div className="rounded-md border bg-slate-50/70 p-3">
              <dt className="flex items-center gap-1.5 text-xs font-medium uppercase tracking-wide text-slate-500">
                <Mail className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Email</span>
              </dt>
              <dd className="mt-1.5 break-all text-sm font-medium text-slate-900">
                {user.email}
              </dd>
            </div>

            <div className="rounded-md border bg-slate-50/70 p-3">
              <dt className="flex items-center gap-1.5 text-xs font-medium uppercase tracking-wide text-slate-500">
                <Shield className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Role</span>
              </dt>
              <dd className="mt-1.5">
                <RoleBadge role={user.role} />
              </dd>
            </div>

            <div className="rounded-md border bg-slate-50/70 p-3">
              <dt className="flex items-center gap-1.5 text-xs font-medium uppercase tracking-wide text-slate-500">
                <UserCheck className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Account Status</span>
              </dt>
              <dd className="mt-1.5">
                <Badge
                  variant="outline"
                  className="inline-flex items-center gap-1 rounded-md border-emerald-200 bg-emerald-50 px-2 py-0.5 text-xs font-medium text-emerald-800"
                >
                  <CheckCircle2 className="h-3 w-3" aria-hidden="true" />
                  <span>{user.isActive ? "Active" : "Inactive"}</span>
                </Badge>
              </dd>
            </div>

            <div className="rounded-md border bg-slate-50/70 p-3">
              <dt className="text-xs font-medium uppercase tracking-wide text-slate-500">
                Member Since
              </dt>
              <dd className="mt-1.5 text-sm font-medium text-slate-900">
                {user.createdAt.toLocaleDateString("en-US", {
                  year: "numeric",
                  month: "short",
                  day: "numeric",
                })}
              </dd>
            </div>
          </dl>
        </CardContent>
      </Card>

      <Card className="bg-white">
        <CardHeader>
          <CardTitle className="text-lg">Edit Profile</CardTitle>
          <CardDescription>
            Changes are recorded in the system audit trail.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <ProfileForm initialName={user.name} />
        </CardContent>
      </Card>
    </div>
  );
}
