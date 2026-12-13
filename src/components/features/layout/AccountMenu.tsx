"use client";

import {
  useCallback,
  useEffect,
  useId,
  useRef,
  useState,
  type KeyboardEvent as ReactKeyboardEvent,
} from "react";
import { useRouter } from "next/navigation";
import { useClerk, useUser } from "@clerk/nextjs";
import { LogOut, Settings, User as UserIcon } from "lucide-react";
import { cn } from "@/lib/utils";

const hasClerkPublishableKey = Boolean(
  process.env.NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY
);

export interface AccountMenuProps {
  userName: string;
  userEmail?: string;
  align?: "left" | "right";
  direction?: "down" | "up";
  variant?: "light" | "dark";
}

function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) {
    return "U";
  }
  return parts
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? "")
    .join("");
}

interface AccountMenuShellProps extends AccountMenuProps {
  avatarUrl?: string;
  onManageAccount: () => Promise<void> | void;
  onSignOut: () => Promise<void> | void;
  isSigningOut: boolean;
}

function AccountMenuShell({
  userName,
  userEmail,
  align = "right",
  direction = "down",
  variant = "light",
  avatarUrl,
  onManageAccount,
  onSignOut,
  isSigningOut,
}: AccountMenuShellProps) {
  const router = useRouter();
  const menuId = useId();
  const [open, setOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const itemRefs = useRef<Array<HTMLButtonElement | null>>([]);
  const pendingFocusIndexRef = useRef<number | null>(null);

  const initials = getInitials(userName);

  const closeMenu = useCallback((restoreFocus: boolean) => {
    setOpen(false);
    if (restoreFocus) {
      triggerRef.current?.focus();
    }
  }, []);

  useEffect(() => {
    if (!open) {
      return;
    }

    const focusIdx = pendingFocusIndexRef.current;
    if (focusIdx !== null) {
      pendingFocusIndexRef.current = null;
      window.requestAnimationFrame(() => {
        const items = itemRefs.current.filter(
          (el): el is HTMLButtonElement => el !== null && !el.disabled
        );
        const target =
          focusIdx < 0 ? items[items.length - 1] : items[focusIdx];
        target?.focus();
      });
    }

    function handlePointerDown(event: PointerEvent) {
      if (
        containerRef.current &&
        !containerRef.current.contains(event.target as Node)
      ) {
        setOpen(false);
      }
    }

    function handleWindowKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") {
        event.preventDefault();
        closeMenu(true);
      }
    }

    document.addEventListener("pointerdown", handlePointerDown);
    window.addEventListener("keydown", handleWindowKeyDown);
    return () => {
      document.removeEventListener("pointerdown", handlePointerDown);
      window.removeEventListener("keydown", handleWindowKeyDown);
    };
  }, [open, closeMenu]);

  function handleTriggerKeyDown(
    event: ReactKeyboardEvent<HTMLButtonElement>
  ): void {
    if (event.key === "ArrowDown" || event.key === "Enter" || event.key === " ") {
      if (!open) {
        event.preventDefault();
        pendingFocusIndexRef.current = 0;
        setOpen(true);
      }
    } else if (event.key === "ArrowUp") {
      event.preventDefault();
      pendingFocusIndexRef.current = -1;
      setOpen(true);
    }
  }

  function handleMenuKeyDown(event: ReactKeyboardEvent<HTMLDivElement>): void {
    const items = itemRefs.current.filter(
      (el): el is HTMLButtonElement => el !== null && !el.disabled
    );
    if (items.length === 0) {
      return;
    }

    const currentIndex = items.findIndex((el) => el === document.activeElement);

    if (event.key === "ArrowDown") {
      event.preventDefault();
      const next = items[(currentIndex + 1) % items.length];
      next?.focus();
    } else if (event.key === "ArrowUp") {
      event.preventDefault();
      const prev = items[(currentIndex - 1 + items.length) % items.length];
      prev?.focus();
    } else if (event.key === "Home") {
      event.preventDefault();
      items[0]?.focus();
    } else if (event.key === "End") {
      event.preventDefault();
      items[items.length - 1]?.focus();
    } else if (event.key === "Tab") {
      setOpen(false);
    }
  }

  const avatarElement = avatarUrl ? (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src={avatarUrl}
      alt=""
      width={28}
      height={28}
      decoding="async"
      className="h-7 w-7 rounded-full object-cover"
    />
  ) : (
    <span
      aria-hidden="true"
      className={cn(
        "inline-flex h-7 w-7 items-center justify-center rounded-full font-sans text-[11px] font-semibold tracking-wide",
        variant === "dark"
          ? "bg-[#356AE6] text-white"
          : "bg-[#16263B] text-white"
      )}
    >
      {initials}
    </span>
  );

  return (
    <div ref={containerRef} className="relative inline-flex shrink-0">
      <button
        ref={triggerRef}
        type="button"
        aria-label={`Open user button for ${userName}`}
        aria-haspopup="menu"
        aria-expanded={open}
        aria-controls={open ? menuId : undefined}
        onClick={() => setOpen((prev) => !prev)}
        onKeyDown={handleTriggerKeyDown}
        className={cn(
          "inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-full transition-opacity duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#356AE6]",
          variant === "dark"
            ? "ring-1 ring-white/20 hover:opacity-90 focus-visible:ring-offset-2 focus-visible:ring-offset-[#16263B]"
            : "ring-1 ring-[#E1E6ED] hover:opacity-90 focus-visible:ring-offset-2 focus-visible:ring-offset-white"
        )}
      >
        {avatarElement}
      </button>

      {open ? (
        <div
          id={menuId}
          role="menu"
          aria-label="Account menu"
          onKeyDown={handleMenuKeyDown}
          className={cn(
            "absolute z-50 w-64 rounded-[8px] border border-[#E1E6ED] bg-white py-1.5 text-left text-[#172335] shadow-lg",
            direction === "up" ? "bottom-full mb-2" : "top-full mt-2",
            align === "left" ? "left-0" : "right-0"
          )}
        >
          <div className="flex items-center gap-2.5 px-3.5 py-2.5">
            {avatarElement}
            <div className="min-w-0 flex-1">
              <p className="truncate text-xs font-semibold text-[#172335]">
                {userName}
              </p>
              {userEmail ? (
                <p className="truncate font-mono text-[11px] text-[#64748B]">
                  {userEmail}
                </p>
              ) : null}
            </div>
          </div>

          <div className="my-1 border-t border-[#E1E6ED]" role="separator" />

          <button
            ref={(el) => {
              itemRefs.current[0] = el;
            }}
            type="button"
            role="menuitem"
            onClick={() => {
              setOpen(false);
              void onManageAccount();
            }}
            className="flex w-full items-center gap-2.5 px-3.5 py-2 text-xs font-medium text-[#172335] transition-colors hover:bg-[#F3F5F8] focus-visible:bg-[#F3F5F8] focus-visible:outline-none"
          >
            <Settings
              className="h-3.5 w-3.5 shrink-0 text-[#64748B]"
              aria-hidden="true"
            />
            <span>Manage account</span>
          </button>

          <button
            ref={(el) => {
              itemRefs.current[1] = el;
            }}
            type="button"
            role="menuitem"
            onClick={() => {
              setOpen(false);
              router.push("/profile");
            }}
            className="flex w-full items-center gap-2.5 px-3.5 py-2 text-xs font-medium text-[#172335] transition-colors hover:bg-[#F3F5F8] focus-visible:bg-[#F3F5F8] focus-visible:outline-none"
          >
            <UserIcon
              className="h-3.5 w-3.5 shrink-0 text-[#64748B]"
              aria-hidden="true"
            />
            <span>Profile &amp; Settings</span>
          </button>

          <div className="my-1 border-t border-[#E1E6ED]" role="separator" />

          <button
            ref={(el) => {
              itemRefs.current[2] = el;
            }}
            type="button"
            role="menuitem"
            disabled={isSigningOut}
            onClick={() => {
              void onSignOut();
            }}
            className="flex w-full items-center gap-2.5 px-3.5 py-2 text-xs font-medium text-[#C44747] transition-colors hover:bg-[#C44747]/10 focus-visible:bg-[#C44747]/10 focus-visible:outline-none disabled:opacity-60"
          >
            <LogOut className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            <span>{isSigningOut ? "Signing out..." : "Sign out"}</span>
          </button>
        </div>
      ) : null}
    </div>
  );
}

function ClerkBackedAccountMenu(props: AccountMenuProps) {
  const clerk = useClerk();
  const { user: clerkUser } = useUser();
  const router = useRouter();
  const [isSigningOut, setIsSigningOut] = useState(false);

  const avatarUrl =
    clerkUser?.hasImage && clerkUser.imageUrl ? clerkUser.imageUrl : undefined;

  async function handleManageAccount(): Promise<void> {
    try {
      const clerkRecord = clerk as unknown as {
        openUserProfile?: () => void;
        redirectToUserProfile?: () => Promise<unknown>;
      };

      // When ClerkProvider has prefetchUI={false}, ClerkUI isn't preloaded.
      // Check whether Clerk's inline UI constructor is ready; if not, redirect
      // to Clerk's hosted Account Portal (or fall back to /profile).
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
  }

  async function handleSignOut(): Promise<void> {
    setIsSigningOut(true);
    try {
      await clerk.signOut({ redirectUrl: "/" });
    } catch {
      window.location.assign("/");
    } finally {
      setIsSigningOut(false);
    }
  }

  return (
    <AccountMenuShell
      {...props}
      avatarUrl={avatarUrl}
      onManageAccount={handleManageAccount}
      onSignOut={handleSignOut}
      isSigningOut={isSigningOut}
    />
  );
}

function FallbackAccountMenu(props: AccountMenuProps) {
  const router = useRouter();

  return (
    <AccountMenuShell
      {...props}
      onManageAccount={() => router.push("/profile")}
      onSignOut={() => router.push("/sign-in")}
      isSigningOut={false}
    />
  );
}

export function AccountMenu(props: AccountMenuProps) {
  if (!hasClerkPublishableKey) {
    return <FallbackAccountMenu {...props} />;
  }

  return <ClerkBackedAccountMenu {...props} />;
}
