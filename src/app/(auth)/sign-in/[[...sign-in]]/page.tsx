import Link from "next/link";
import { SignIn } from "@clerk/nextjs";
import { DemoCredentialsPanel } from "@/components/features/auth/DemoCredentialsPanel";
import { BrandLogo } from "@/components/features/layout/BrandLogo";
import { DashboardPrefetcher } from "@/components/features/layout/DashboardPrefetcher";

export const dynamic = "force-dynamic";

export default function SignInPage() {
  return (
    <main className="flex min-h-screen flex-col items-center justify-center gap-5 bg-slate-50 px-4 py-8">
      <DashboardPrefetcher />
      <Link
        href="/"
        className="rounded-md focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-blue-700"
      >
        <BrandLogo size="lg" />
      </Link>
      <SignIn fallbackRedirectUrl="/dashboard" signUpUrl="/sign-up" />
      <DemoCredentialsPanel />
    </main>
  );
}
