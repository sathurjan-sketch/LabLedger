"use client";

import { useEffect, useRef } from "react";
import { useRouter } from "next/navigation";
import { ClerkProvider, useAuth, useClerk, useUser } from "@clerk/nextjs";

export type ClerkPendingAction = "manageAccount" | "signOut" | null;

export interface ClerkRuntimeProps {
  pendingAction: ClerkPendingAction;
  onActionHandled: () => void;
  onAvatarUrl: (url: string | undefined) => void;
}

function ClerkRuntimeInner({
  pendingAction,
  onActionHandled,
  onAvatarUrl,
}: ClerkRuntimeProps) {
  const { isLoaded } = useAuth();
  const clerk = useClerk();
  const { user: clerkUser } = useUser();
  const router = useRouter();
  const runningActionRef = useRef<ClerkPendingAction>(null);

  const avatarUrl =
    clerkUser?.hasImage && clerkUser.imageUrl ? clerkUser.imageUrl : undefined;

  useEffect(() => {
    onAvatarUrl(avatarUrl);
  }, [avatarUrl, onAvatarUrl]);

  useEffect(() => {
    if (!pendingAction || !isLoaded) {
      return;
    }
    if (runningActionRef.current === pendingAction) {
      return;
    }
    runningActionRef.current = pendingAction;

    async function runAction(action: Exclude<ClerkPendingAction, null>) {
      if (action === "manageAccount") {
        try {
          const clerkRecord = clerk as unknown as {
            openUserProfile?: () => void;
            redirectToUserProfile?: () => Promise<unknown>;
          };

          const hasInlineUi = Boolean(
            (globalThis as Record<string, unknown>).__internal_ClerkUICtor
          );

          if (hasInlineUi && typeof clerkRecord.openUserProfile === "function") {
            clerkRecord.openUserProfile();
            return;
          }

          if (typeof clerkRecord.redirectToUserProfile === "function") {
            await clerkRecord.redirectToUserProfile();
            return;
          }
        } catch {
          // Fall back to in-app profile page if Clerk Account Portal is unavailable
        }
        router.push("/profile");
        return;
      }

      if (action === "signOut") {
        try {
          await clerk.signOut({ redirectUrl: "/" });
        } catch {
          window.location.assign("/");
        }
      }
    }

    void runAction(pendingAction).finally(() => {
      runningActionRef.current = null;
      onActionHandled();
    });
  }, [pendingAction, isLoaded, clerk, router, onActionHandled]);

  return null;
}

export function ClerkRuntime(props: ClerkRuntimeProps) {
  const publishableKey = process.env.NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY;

  if (!publishableKey) {
    return null;
  }

  return (
    <ClerkProvider
      publishableKey={publishableKey}
      prefetchUI={false}
      signInUrl="/sign-in"
      signUpUrl="/sign-up"
      signInFallbackRedirectUrl="/dashboard"
      signUpFallbackRedirectUrl="/dashboard"
      afterSignOutUrl="/"
    >
      <ClerkRuntimeInner {...props} />
    </ClerkProvider>
  );
}
