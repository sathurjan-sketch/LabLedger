import Link from "next/link";
import { redirect } from "next/navigation";
import { SignIn } from "@clerk/nextjs";
import { auth } from "@clerk/nextjs/server";
import { AuthRedirectGuard } from "@/components/features/auth/AuthRedirectGuard";
import { DemoCredentialsPanel } from "@/components/features/auth/DemoCredentialsPanel";
import { BrandLogo } from "@/components/features/layout/BrandLogo";
import { resolveSafePostAuthRedirect } from "@/lib/auth-redirect";

export const dynamic = "force-dynamic";

interface SignInPageProps {
  params: Promise<{ "sign-in"?: string[] }>;
  searchParams: Promise<{ redirect_url?: string }>;
}

export default async function SignInPage({
  params,
  searchParams,
}: SignInPageProps) {
  const [resolvedParams, resolvedSearchParams] = await Promise.all([
    params,
    searchParams,
  ]);
  const isRootSignInPath = !resolvedParams["sign-in"]?.length;

  let signedInRedirectTarget: string | null = null;
  if (isRootSignInPath && process.env.NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY) {
    try {
      const { userId } = await auth();
      if (userId) {
        const appOrigin = process.env.NEXT_PUBLIC_APP_URL
          ? new URL(process.env.NEXT_PUBLIC_APP_URL).origin
          : undefined;
        signedInRedirectTarget = resolveSafePostAuthRedirect(
          resolvedSearchParams.redirect_url,
          appOrigin
        );
      }
    } catch {
      signedInRedirectTarget = null;
    }
  }

  if (signedInRedirectTarget) {
    redirect(signedInRedirectTarget);
  }

  return (
    <main className="ll-tech-grid flex min-h-screen flex-col items-center justify-center gap-5 bg-[#F3F5F8] px-4 py-8">
      <AuthRedirectGuard />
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
      <SignIn
        path="/sign-in"
        routing="path"
        signUpUrl="/sign-up"
        fallbackRedirectUrl="/dashboard"
      />
      <DemoCredentialsPanel />
    </main>
  );
}
