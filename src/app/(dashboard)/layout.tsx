import type { ReactNode } from "react";
import { unstable_cache } from "next/cache";
import Link from "next/link";
import { redirect } from "next/navigation";
import { ClerkProvider, SignOutButton } from "@clerk/nextjs";
import type { Role, User } from "@prisma/client";
import { LogOut, ShieldAlert } from "lucide-react";
import { BrandLogo } from "@/components/features/layout/BrandLogo";
import { Navbar } from "@/components/features/layout/Navbar";
import {
  Sidebar,
  type SidebarCounts,
} from "@/components/features/layout/Sidebar";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { requireUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { ForbiddenError, UnauthorizedError } from "@/lib/errors";

export const dynamic = "force-dynamic";

function DeactivatedAccountView() {
  const hasClerkKey = Boolean(process.env.NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY);

  return (
    <main className="ll-tech-grid flex min-h-screen flex-col items-center justify-center gap-6 bg-[#F3F5F8] p-4">
      <BrandLogo size="lg" variant="light" />
      <Card className="w-full max-w-md bg-white" role="alert">
        <CardHeader className="text-center">
          <div className="mx-auto mb-3 inline-flex h-11 w-11 items-center justify-center rounded-[6px] border border-[#C44747]/25 bg-[#C44747]/10 text-[#C44747]">
            <ShieldAlert className="h-5 w-5" aria-hidden="true" />
          </div>
          <CardTitle className="text-lg">Account Deactivated</CardTitle>
          <CardDescription>
            Your LabLedger account has been deactivated and cannot access
            protected laboratory resources.
          </CardDescription>
        </CardHeader>
        <CardContent className="text-center text-sm text-slate-600">
          Please contact a laboratory administrator if you believe this is a
          mistake or need your access restored.
        </CardContent>
        <CardFooter className="flex justify-center">
          {hasClerkKey ? (
            <SignOutButton redirectUrl="/">
              <Button variant="outline">
                <LogOut className="h-4 w-4" aria-hidden="true" />
                <span>Sign Out</span>
              </Button>
            </SignOutButton>
          ) : (
            <Button variant="outline" asChild>
              <Link href="/sign-in">
                <LogOut className="h-4 w-4" aria-hidden="true" />
                <span>Sign Out</span>
              </Link>
            </Button>
          )}
        </CardFooter>
      </Card>
    </main>
  );
}

interface SidebarCountRow {
  borrowings: bigint;
  maintenance: bigint;
}

const getCachedSidebarCounts = unstable_cache(
  async (userId: string, role: Role): Promise<SidebarCounts> => {
    const isStudent = role === "STUDENT";
    const rows = isStudent
      ? await db.$queryRaw<SidebarCountRow[]>`
          SELECT
            (SELECT COUNT(*) FROM "BorrowRequest" WHERE "studentId" = ${userId} AND "status" IN ('PENDING', 'ISSUED')) AS borrowings,
            (SELECT COUNT(*) FROM "DamageReport" WHERE "reportedById" = ${userId} AND "status" IN ('PENDING_VERIFICATION', 'VERIFIED', 'IN_REPAIR')) AS maintenance
        `
      : await db.$queryRaw<SidebarCountRow[]>`
          SELECT
            (SELECT COUNT(*) FROM "BorrowRequest" WHERE "status" = 'PENDING') AS borrowings,
            (SELECT COUNT(*) FROM "DamageReport" WHERE "status" IN ('PENDING_VERIFICATION', 'VERIFIED', 'IN_REPAIR')) AS maintenance
        `;
    const row = rows[0];
    return {
      borrowings: row ? Number(row.borrowings) : 0,
      maintenance: row ? Number(row.maintenance) : 0,
    };
  },
  ["sidebar-counts"],
  { revalidate: 20, tags: ["sidebar-counts"] }
);

async function getSidebarCounts(user: User): Promise<SidebarCounts> {
  try {
    return await getCachedSidebarCounts(user.id, user.role);
  } catch {
    return {};
  }
}

export default async function DashboardLayout({
  children,
}: Readonly<{
  children: ReactNode;
}>) {
  let user: User | null = null;
  let isDeactivated = false;

  try {
    user = await requireUser();
  } catch (error: unknown) {
    if (error instanceof UnauthorizedError) {
      redirect("/sign-in");
    }
    if (error instanceof ForbiddenError) {
      isDeactivated = true;
    } else {
      throw error;
    }
  }

  const hasClerkKey = Boolean(process.env.NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY);

  const wrapWithClerk = (node: ReactNode): ReactNode =>
    hasClerkKey ? (
      <ClerkProvider
        prefetchUI={false}
        signInUrl="/sign-in"
        signUpUrl="/sign-up"
        signInFallbackRedirectUrl="/dashboard"
        signUpFallbackRedirectUrl="/dashboard"
        afterSignOutUrl="/"
      >
        {node}
      </ClerkProvider>
    ) : (
      node
    );

  if (isDeactivated || !user) {
    return wrapWithClerk(<DeactivatedAccountView />);
  }

  const counts = await getSidebarCounts(user);

  return wrapWithClerk(
    <div className="flex min-h-screen bg-[#F3F5F8] text-[#172335]">
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 focus:rounded-[6px] focus:bg-[#16263B] focus:px-4 focus:py-2 focus:text-sm focus:font-medium focus:text-white focus:outline-none focus:ring-2 focus:ring-[#356AE6]"
      >
        Skip to main content
      </a>
      <Sidebar
        role={user.role}
        userName={user.name}
        userEmail={user.email}
        counts={counts}
      />
      <div className="flex min-w-0 flex-1 flex-col">
        <Navbar
          userName={user.name}
          userEmail={user.email}
          role={user.role}
          counts={counts}
        />
        <main id="main-content" className="flex-1 p-4 sm:p-6">
          {children}
        </main>
      </div>
    </div>
  );
}
