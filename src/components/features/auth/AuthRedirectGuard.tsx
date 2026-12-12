"use client";

import { Suspense, useEffect, useRef } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { useAuth } from "@clerk/nextjs";
import { ArrowRight, Loader2 } from "lucide-react";
import { resolveSafePostAuthRedirect } from "@/lib/auth-redirect";

const hasClerkPublishableKey = Boolean(
  process.env.NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY
);

export interface AuthRedirectGuardProps {
  targetRedirectUrl?: string;
}

function ClerkAuthRedirectWatcher({
  targetRedirectUrl,
}: AuthRedirectGuardProps) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { isLoaded, isSignedIn } = useAuth();
  const redirectedRef = useRef(false);

  const rawRedirectUrl = searchParams.get("redirect_url") ?? targetRedirectUrl;
  const resolvedTarget = resolveSafePostAuthRedirect(
    rawRedirectUrl,
    typeof window !== "undefined" ? window.location.origin : undefined
  );

  useEffect(() => {
    router.prefetch("/dashboard");
  }, [router]);

  useEffect(() => {
    if (!isLoaded || !isSignedIn || redirectedRef.current) {
      return;
    }

    redirectedRef.current = true;
    window.location.assign(resolvedTarget);
  }, [isLoaded, isSignedIn, resolvedTarget]);

  if (!isLoaded || !isSignedIn) {
    return null;
  }

  return (
    <div
      role="status"
      aria-live="polite"
      className="flex w-full max-w-[400px] items-center justify-between gap-3 rounded-[8px] border border-[#E1E6ED] bg-white px-4 py-3 text-sm text-[#172335] shadow-[0_1px_2px_rgba(22,38,59,0.03)]"
    >
      <div className="flex min-w-0 items-center gap-2.5">
        <Loader2
          className="h-4 w-4 shrink-0 animate-spin text-[#356AE6]"
          aria-hidden="true"
        />
        <span className="text-xs font-medium text-[#172335]">
          Authenticated — opening Laboratory Overview...
        </span>
      </div>
      <a
        href={resolvedTarget}
        className="inline-flex shrink-0 items-center gap-1 rounded-[6px] border border-[#E1E6ED] bg-[#F3F5F8] px-2.5 py-1 text-xs font-medium text-[#356AE6] transition-colors duration-150 hover:border-[#356AE6] hover:bg-white"
      >
        <span>Continue to Dashboard</span>
        <ArrowRight className="h-3 w-3" aria-hidden="true" />
      </a>
    </div>
  );
}

function FallbackDashboardPrefetcher() {
  const router = useRouter();

  useEffect(() => {
    router.prefetch("/dashboard");
  }, [router]);

  return null;
}

export function AuthRedirectGuard({
  targetRedirectUrl,
}: AuthRedirectGuardProps) {
  if (!hasClerkPublishableKey) {
    return <FallbackDashboardPrefetcher />;
  }

  return (
    <Suspense fallback={null}>
      <ClerkAuthRedirectWatcher targetRedirectUrl={targetRedirectUrl} />
    </Suspense>
  );
}
