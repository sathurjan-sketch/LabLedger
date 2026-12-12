import Link from "next/link";
import { SignIn } from "@clerk/nextjs";
import { BrandLogo } from "@/components/features/layout/BrandLogo";
import { DashboardPrefetcher } from "@/components/features/layout/DashboardPrefetcher";

export const dynamic = "force-dynamic";

export default function SignInPage() {
  return (
    <main className="flex min-h-screen flex-col items-center justify-center gap-6 bg-[#eef3f8] p-4">
      <DashboardPrefetcher />
      <Link
        href="/"
        className="rounded-xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
      >
        <BrandLogo size="lg" />
      </Link>
      <SignIn fallbackRedirectUrl="/dashboard" signUpUrl="/sign-up" />
    </main>
  );
}
