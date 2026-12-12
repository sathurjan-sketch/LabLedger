import Link from "next/link";
import { SignUp } from "@clerk/nextjs";
import { BrandLogo } from "@/components/features/layout/BrandLogo";
import { DashboardPrefetcher } from "@/components/features/layout/DashboardPrefetcher";

export const dynamic = "force-dynamic";

export default function SignUpPage() {
  return (
    <main className="ll-tech-grid flex min-h-screen flex-col items-center justify-center gap-5 bg-[#F3F5F8] px-4 py-8">
      <DashboardPrefetcher />
      <div className="flex flex-col items-center gap-1.5 text-center">
        <Link
          href="/"
          className="rounded-[6px] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#356AE6]/25"
        >
          <BrandLogo size="lg" variant="light" />
        </Link>
        <p className="font-mono text-[11px] uppercase tracking-[0.12em] text-[#64748B]">
          Engineering Laboratory Asset Operations
        </p>
      </div>
      <SignUp fallbackRedirectUrl="/dashboard" signInUrl="/sign-in" />
    </main>
  );
}
