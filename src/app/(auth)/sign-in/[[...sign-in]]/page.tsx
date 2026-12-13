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
          prefetch={false}
          className="rounded-[6px] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#356AE6]/25"
        >
          <BrandLogo size="lg" variant="light" />
        </Link>
        <p className="font-mono text-[11px] uppercase tracking-[0.12em] text-[#64748B]">
          Engineering Laboratory Asset Operations
        </p>
      </div>
      <AuthRedirectGuard targetRedirectUrl={targetRedirectUrl} />
      <div className="flex min-h-[490px] w-full max-w-[400px] items-start justify-center">
        <SignIn
          path="/sign-in"
          routing="path"
          signUpUrl="/sign-up"
          forceRedirectUrl={targetRedirectUrl}
          fallbackRedirectUrl="/dashboard"
          fallback={
            <div
              aria-label="Loading sign-in form"
              className="w-full rounded-[8px] border border-[#E1E6ED] bg-white p-6 shadow-[0_1px_2px_rgba(22,38,59,0.03)]"
            >
              <div className="mx-auto h-5 w-44 animate-pulse rounded bg-[#E1E6ED]" />
              <div className="mx-auto mt-2.5 h-3.5 w-60 animate-pulse rounded bg-[#F3F5F8]" />
              <div className="mt-6 h-10 w-full animate-pulse rounded-[6px] bg-[#F3F5F8]" />
              <div className="my-5 h-px w-full bg-[#E1E6ED]" />
              <div className="h-3.5 w-24 animate-pulse rounded bg-[#E1E6ED]" />
              <div className="mt-2 h-10 w-full animate-pulse rounded-[6px] bg-[#F3F5F8]" />
              <div className="mt-5 h-10 w-full animate-pulse rounded-[6px] bg-[#356AE6]/20" />
              <div className="mx-auto mt-10 h-3.5 w-48 animate-pulse rounded bg-[#F3F5F8]" />
            </div>
          }
        />
      </div>
      <DemoCredentialsPanel />
    </main>
  );
}
