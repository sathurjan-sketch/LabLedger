"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import dynamic from "next/dynamic";
import { useRouter } from "next/navigation";
import type { ClerkPendingAction } from "@/components/features/layout/ClerkRuntime";

const LazyClerkRuntime = dynamic(
  () =>
    import("@/components/features/layout/ClerkRuntime").then(
      (mod) => mod.ClerkRuntime
    ),
  { ssr: false }
);

export interface ClerkBridgeContextValue {
  avatarUrl: string | undefined;
  isSigningOut: boolean;
  isOpeningAccount: boolean;
  warmClerk: () => void;
  requestManageAccount: () => void;
  requestSignOut: () => void;
}

const ClerkBridgeContext = createContext<ClerkBridgeContextValue | null>(null);

export interface ClerkBridgeProviderProps {
  hasClerkKey: boolean;
  eagerMount?: boolean;
  children: ReactNode;
}

export function ClerkBridgeProvider({
  hasClerkKey,
  eagerMount = false,
  children,
}: ClerkBridgeProviderProps) {
  const router = useRouter();
  const [mountedClerk, setMountedClerk] = useState(eagerMount);
  const [avatarUrl, setAvatarUrl] = useState<string | undefined>(undefined);
  const [pendingAction, setPendingAction] = useState<ClerkPendingAction>(null);

  useEffect(() => {
    if (!hasClerkKey || mountedClerk) {
      return;
    }

    // Defer background Clerk client hydration well past initial paint/LCP/INP
    // while keeping automatic 60-second session token refresh active.
    let idleId: number | null = null;
    const timer = window.setTimeout(() => {
      if (typeof window.requestIdleCallback === "function") {
        idleId = window.requestIdleCallback(
          () => setMountedClerk(true),
          { timeout: 3000 }
        );
      } else {
        setMountedClerk(true);
      }
    }, 5500);

    return () => {
      window.clearTimeout(timer);
      if (
        idleId !== null &&
        typeof window.cancelIdleCallback === "function"
      ) {
        window.cancelIdleCallback(idleId);
      }
    };
  }, [hasClerkKey, mountedClerk]);

  const warmClerk = useCallback(() => {
    if (hasClerkKey) {
      setMountedClerk(true);
    }
  }, [hasClerkKey]);

  const requestManageAccount = useCallback(() => {
    if (!hasClerkKey) {
      router.push("/profile");
      return;
    }
    setMountedClerk(true);
    setPendingAction("manageAccount");
  }, [hasClerkKey, router]);

  const requestSignOut = useCallback(() => {
    if (!hasClerkKey) {
      router.push("/sign-in");
      return;
    }
    setMountedClerk(true);
    setPendingAction("signOut");
  }, [hasClerkKey, router]);

  const handleActionHandled = useCallback(() => {
    setPendingAction(null);
  }, []);

  const value = useMemo<ClerkBridgeContextValue>(
    () => ({
      avatarUrl,
      isSigningOut: pendingAction === "signOut",
      isOpeningAccount: pendingAction === "manageAccount",
      warmClerk,
      requestManageAccount,
      requestSignOut,
    }),
    [avatarUrl, pendingAction, warmClerk, requestManageAccount, requestSignOut]
  );

  return (
    <ClerkBridgeContext.Provider value={value}>
      {children}
      {hasClerkKey && mountedClerk ? (
        <LazyClerkRuntime
          pendingAction={pendingAction}
          onActionHandled={handleActionHandled}
          onAvatarUrl={setAvatarUrl}
        />
      ) : null}
    </ClerkBridgeContext.Provider>
  );
}

export function useClerkBridge(): ClerkBridgeContextValue {
  const ctx = useContext(ClerkBridgeContext);
  const router = useRouter();

  return useMemo<ClerkBridgeContextValue>(() => {
    if (ctx) {
      return ctx;
    }
    return {
      avatarUrl: undefined,
      isSigningOut: false,
      isOpeningAccount: false,
      warmClerk: () => {},
      requestManageAccount: () => router.push("/profile"),
      requestSignOut: () => router.push("/sign-in"),
    };
  }, [ctx, router]);
}
