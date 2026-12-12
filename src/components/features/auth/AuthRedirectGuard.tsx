"use client";

import { Suspense, useEffect, useRef } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { useAuth } from "@clerk/nextjs";
import { resolveSafePostAuthRedirect } from "@/lib/auth-redirect";

const hasClerkPublishableKey = Boolean(
  process.env.NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY
);

function ClerkAuthRedirectWatcher() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { isLoaded, isSignedIn } = useAuth();
  const redirectedRef = useRef(false);

  useEffect(() => {
    router.prefetch("/dashboard");
  }, [router]);

  useEffect(() => {
    if (!isLoaded || !isSignedIn || redirectedRef.current) {
      return;
    }

    redirectedRef.current = true;
    const rawRedirectUrl = searchParams.get("redirect_url");
    const target = resolveSafePostAuthRedirect(
      rawRedirectUrl,
      typeof window !== "undefined" ? window.location.origin : undefined
    );
    router.replace(target);
  }, [isLoaded, isSignedIn, router, searchParams]);

  return null;
}

function FallbackDashboardPrefetcher() {
  const router = useRouter();

  useEffect(() => {
    router.prefetch("/dashboard");
  }, [router]);

  return null;
}

export function AuthRedirectGuard() {
  if (!hasClerkPublishableKey) {
    return <FallbackDashboardPrefetcher />;
  }

  return (
    <Suspense fallback={null}>
      <ClerkAuthRedirectWatcher />
    </Suspense>
  );
}
