import Link from "next/link";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { SignIn } from "@clerk/nextjs";
import { auth } from "@clerk/nextjs/server";
import { AuthRedirectGuard } from "@/components/features/auth/AuthRedirectGuard";
import { DemoCredentialsPanel } from "@/components/features/auth/DemoCredentialsPanel";
import { BrandLogo } from "@/components/features/layout/BrandLogo";
import { resolveSafePostAuthRedirect } from "@/lib/auth-redirect";

export const dynamic = "force-dynamic";

interface SignInPageProps {
  searchParams: Promise<{ redirect_url?: string | string[] }>;
}

async function getRequestOrigin(): Promise<string | undefined> {
  try {
    const requestHeaders = await headers();
    const rawHost =
      requestHeaders.get("x-forwarded-host") ?? requestHeaders.get("host");
    if (rawHost) {
      const host = rawHost.split(",")[0]?.trim();
      if (host) {
        const rawProto = requestHeaders.get("x-forwarded-proto");
        const proto =
          rawProto?.split(",")[0]?.trim() ||
          (host.startsWith("localhost") || host.startsWith("127.0.0.1")
            ? "http"
            : "https");
        return new URL(`${proto}://${host}`).origin;
      }
    }
  } catch {
    // Fall back to NEXT_PUBLIC_APP_URL if request headers are unavailable
  }

  if (!process.env.NEXT_PUBLIC_APP_URL) {
    return undefined;
  }
  try {
    return new URL(process.env.NEXT_PUBLIC_APP_URL).origin;
  } catch {
    return undefined;
  }
}

export default async function SignInPage({ searchParams }: SignInPageProps) {
  const [resolvedSearchParams, requestOrigin] = await Promise.all([
    searchParams,
    getRequestOrigin(),
  ]);
  const rawRedirectUrl = Array.isArray(resolvedSearchParams.redirect_url)
    ? resolvedSearchParams.redirect_url[0]
    : resolvedSearchParams.redirect_url;

  const targetRedirectUrl = resolveSafePostAuthRedirect(
    rawRedirectUrl,
    requestOrigin
  );

  let isSignedIn = false;
  if (process.env.NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY) {
    try {
      const { userId } = await auth();
      isSignedIn = Boolean(userId);
    } catch {
      isSignedIn = false;
    }
  }

  if (isSignedIn) {
    redirect(targetRedirectUrl);
  }

  return (
    <main className="ll-tech-grid flex min-h-screen flex-col items-center justify-center gap-5 bg-[#F3F5F8] px-4 py-8">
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
      <AuthRedirectGuard targetRedirectUrl={targetRedirectUrl} />
      <SignIn
        path="/sign-in"
        routing="path"
        signUpUrl="/sign-up"
        forceRedirectUrl={targetRedirectUrl}
        fallbackRedirectUrl="/dashboard"
      />
      <DemoCredentialsPanel />
    </main>
  );
}
