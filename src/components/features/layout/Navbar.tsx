"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { UserButton } from "@clerk/nextjs";
import type { Role } from "@prisma/client";
import {
  ArrowRight,
  Check,
  Menu,
  Plus,
  QrCode,
  RotateCcw,
  Search,
  X,
} from "lucide-react";
import { BrandLogo } from "@/components/features/layout/BrandLogo";
import { RoleBadge } from "@/components/features/layout/RoleBadge";
import {
  SidebarNavList,
  type SidebarCounts,
} from "@/components/features/layout/Sidebar";
import { Button } from "@/components/ui/button";

export interface NavbarProps {
  userName: string;
  role: Role;
  counts?: SidebarCounts;
}

const hasClerkPublishableKey = Boolean(
  process.env.NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY
);

const CUID_PATTERN = /^c[a-z0-9]{20,}$/i;
const EQUIPMENT_PATH_PATTERN = /\/equipment\/([a-z0-9_-]+)/i;

const ROLE_LABELS: Readonly<Record<Role, string>> = {
  STUDENT: "Student",
  LAB_ASSISTANT: "Lab Assistant",
  ADMIN: "Administrator",
};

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

function getSectionLabel(pathname: string): string {
  if (pathname === "/dashboard") return "Overview";
  if (pathname === "/equipment") return "Equipment Inventory";
  if (pathname.startsWith("/equipment/")) return "Equipment Details";
  if (pathname.startsWith("/borrowings")) return "Borrowing & Loans";
  if (pathname.startsWith("/maintenance")) return "Maintenance & Damage";
  if (pathname.startsWith("/profile")) return "Settings";
  if (pathname.startsWith("/admin/users")) return "Users";
  if (pathname.startsWith("/admin/taxonomy")) return "Categories & Locations";
  if (pathname.startsWith("/admin/audit-logs")) return "Audit Logs";
  return "Workspace";
}

function resolveQrLookupTarget(rawValue: string): string {
  const trimmed = rawValue.trim();
  if (!trimmed) {
    return "/equipment";
  }

  const pathMatch = trimmed.match(EQUIPMENT_PATH_PATTERN);
  if (pathMatch?.[1] && pathMatch[1] !== "new") {
    return `/equipment/${encodeURIComponent(pathMatch[1])}`;
  }

  if (CUID_PATTERN.test(trimmed)) {
    return `/equipment/${encodeURIComponent(trimmed)}`;
  }

  return `/equipment?search=${encodeURIComponent(trimmed)}`;
}

export function Navbar({ userName, role, counts }: NavbarProps) {
  const pathname = usePathname();
  const router = useRouter();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [qrModalOpen, setQrModalOpen] = useState(false);
  const [resetModalOpen, setResetModalOpen] = useState(false);
  const [isResettingDemo, setIsResettingDemo] = useState(false);
  const [resetError, setResetError] = useState<string | null>(null);
  const [resetSuccess, setResetSuccess] = useState(false);
  const [quickQuery, setQuickQuery] = useState("");
  const [qrInput, setQrInput] = useState("");
  const searchInputRef = useRef<HTMLInputElement>(null);
  const qrInputRef = useRef<HTMLInputElement>(null);

  const isStaff = role === "LAB_ASSISTANT" || role === "ADMIN";
  const isAdmin = role === "ADMIN";
  const sectionLabel = getSectionLabel(pathname);

  useEffect(() => {
    if (!resetSuccess) {
      return;
    }
    const timer = window.setTimeout(() => {
      setResetSuccess(false);
    }, 2500);
    return () => window.clearTimeout(timer);
  }, [resetSuccess]);

  useEffect(() => {
    if (qrModalOpen) {
      qrInputRef.current?.focus();
    }
  }, [qrModalOpen]);

  useEffect(() => {
    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") {
        if (qrModalOpen) {
          setQrModalOpen(false);
        }
        if (resetModalOpen && !isResettingDemo) {
          setResetModalOpen(false);
          setResetError(null);
        }
        if (mobileMenuOpen) {
          setMobileMenuOpen(false);
        }
      }
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "k") {
        event.preventDefault();
        searchInputRef.current?.focus();
      }
    }
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [isResettingDemo, mobileMenuOpen, qrModalOpen, resetModalOpen]);

  async function handleConfirmDemoReset(): Promise<void> {
    setIsResettingDemo(true);
    setResetError(null);

    try {
      const response = await fetch("/api/demo/reset", {
        method: "POST",
      });

      if (!response.ok) {
        let message = "Failed to reset demo data.";
        try {
          const payload = (await response.json()) as {
            error?: { message?: string };
          };
          if (payload.error?.message) {
            message = payload.error.message;
          }
        } catch {
          // Use fallback message
        }
        setResetError(message);
        return;
      }

      setResetModalOpen(false);
      setResetSuccess(true);
      router.refresh();
    } catch {
      setResetError("Network error while resetting demo data.");
    } finally {
      setIsResettingDemo(false);
    }
  }

  function handleQuickSearch(event: FormEvent<HTMLFormElement>): void {
    event.preventDefault();
    const trimmed = quickQuery.trim();
    if (!trimmed) {
      router.push("/equipment");
      return;
    }
    router.push(`/equipment?search=${encodeURIComponent(trimmed)}`);
  }

  function handleQrLookupSubmit(event: FormEvent<HTMLFormElement>): void {
    event.preventDefault();
    const target = resolveQrLookupTarget(qrInput);
    setQrModalOpen(false);
    setQrInput("");
    router.push(target);
  }

  return (
    <>
      <header className="sticky top-0 z-30 flex h-14 items-center justify-between gap-3 border-b border-[#E1E6ED] bg-white px-4 sm:px-6 print:hidden">
        <div className="flex min-w-0 items-center gap-3">
          <Button
            type="button"
            variant="ghost"
            size="icon"
            className="h-8 w-8 lg:hidden"
            aria-label={
              mobileMenuOpen ? "Close navigation menu" : "Open navigation menu"
            }
            aria-expanded={mobileMenuOpen}
            aria-controls="mobile-navigation-drawer"
            onClick={() => setMobileMenuOpen((prev) => !prev)}
          >
            {mobileMenuOpen ? (
              <X className="h-4 w-4" aria-hidden="true" />
            ) : (
              <Menu className="h-4 w-4" aria-hidden="true" />
            )}
          </Button>

          <Link
            href="/dashboard"
            className="rounded-[6px] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#356AE6]/25 lg:hidden"
          >
            <BrandLogo size="sm" variant="light" />
          </Link>

          <nav
            aria-label="Breadcrumb"
            className="hidden items-center gap-2 text-sm lg:flex"
          >
            <Link
              href="/dashboard"
              className="text-[#64748B] transition-colors hover:text-[#172335]"
            >
              LabLedger
            </Link>
            <span className="text-[#CBD5E1]" aria-hidden="true">
              /
            </span>
            <span className="truncate font-medium text-[#172335]">
              {sectionLabel}
            </span>
          </nav>
        </div>

        <form
          onSubmit={handleQuickSearch}
          role="search"
          aria-label="Global asset search"
          className="hidden max-w-md flex-1 md:flex"
        >
          <div className="relative w-full">
            <Search
              className="pointer-events-none absolute left-2.5 top-1/2 h-4 w-4 -translate-y-1/2 stroke-[1.75] text-[#64748B]"
              aria-hidden="true"
            />
            <input
              ref={searchInputRef}
              type="search"
              value={quickQuery}
              onChange={(event) => setQuickQuery(event.target.value)}
              placeholder="Search Asset ID, model, or serial..."
              aria-label="Search Asset ID, model, or serial"
              className="h-8 w-full rounded-[6px] border border-[#E1E6ED] bg-[#F3F5F8] pl-8 pr-11 text-sm text-[#172335] placeholder:text-[#64748B]/75 transition-colors focus:border-[#356AE6] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#356AE6]/25"
            />
            <kbd
              aria-hidden="true"
              className="pointer-events-none absolute right-2 top-1/2 -translate-y-1/2 rounded-[4px] border border-[#E1E6ED] bg-white px-1.5 py-0.5 font-mono text-[10px] font-medium text-[#64748B]"
            >
              ⌘K
            </kbd>
          </div>
        </form>

        <div className="flex items-center gap-2">
          {isAdmin ? (
            <Button
              type="button"
              size="sm"
              variant="outline"
              className="h-8 rounded-[6px] border-[#E1E6ED] bg-white px-2.5 text-xs font-medium text-[#172335] hover:bg-[#F3F5F8]"
              onClick={() => {
                setResetError(null);
                setResetModalOpen(true);
              }}
              disabled={isResettingDemo}
              aria-haspopup="dialog"
              aria-expanded={resetModalOpen}
              aria-label="Reset Demo"
              title="Restore seeded laboratory demo dataset"
            >
              {resetSuccess ? (
                <Check
                  className="h-3.5 w-3.5 stroke-[2] text-[#16835D]"
                  aria-hidden="true"
                />
              ) : (
                <RotateCcw
                  className={`h-3.5 w-3.5 stroke-[1.75] ${
                    isResettingDemo ? "animate-spin" : ""
                  }`}
                  aria-hidden="true"
                />
              )}
              <span className="hidden md:inline">
                {isResettingDemo
                  ? "Resetting..."
                  : resetSuccess
                    ? "Demo Reset"
                    : "Reset Demo"}
              </span>
            </Button>
          ) : null}

          <Button
            type="button"
            size="sm"
            variant="outline"
            className="h-8 rounded-[6px] border-[#E1E6ED] bg-white px-2.5 text-xs font-medium text-[#172335] hover:bg-[#F3F5F8]"
            onClick={() => setQrModalOpen(true)}
            aria-haspopup="dialog"
            aria-expanded={qrModalOpen}
          >
            <QrCode className="h-3.5 w-3.5 stroke-[1.75]" aria-hidden="true" />
            <span className="hidden sm:inline">QR Lookup</span>
          </Button>

          {isStaff ? (
            <Button
              size="sm"
              className="h-8 rounded-[6px] bg-[#356AE6] px-3 text-xs font-medium text-white hover:bg-[#2857C8]"
              asChild
            >
              <Link href="/equipment?create=1">
                <Plus className="h-3.5 w-3.5 stroke-[1.75]" aria-hidden="true" />
                <span className="hidden sm:inline">Add Equipment</span>
              </Link>
            </Button>
          ) : null}

          <div className="ml-1 flex items-center gap-2.5 border-l border-[#E1E6ED] pl-3">
            <RoleBadge role={role} className="hidden sm:inline-flex" />
            {hasClerkPublishableKey ? (
              <UserButton />
            ) : (
              <span
                aria-label={userName}
                className="inline-flex h-7 w-7 items-center justify-center rounded-[4px] border border-[#E1E6ED] bg-[#F3F5F8] font-mono text-[11px] font-semibold text-[#172335]"
              >
                {getInitials(userName)}
              </span>
            )}
          </div>
        </div>
      </header>

      {/* Lightweight QR Lookup Modal */}
      {qrModalOpen ? (
        <div
          className="fixed inset-0 z-50 flex items-start justify-center p-4 pt-20 sm:pt-24"
          role="dialog"
          aria-modal="true"
          aria-labelledby="qr-lookup-modal-title"
        >
          <div
            className="fixed inset-0 bg-[#16263B]/35"
            aria-hidden="true"
            onClick={() => setQrModalOpen(false)}
          />
          <div className="relative z-10 w-full max-w-md rounded-[8px] border border-[#E1E6ED] bg-white p-5 shadow-lg">
            <div className="flex items-start justify-between gap-3">
              <div>
                <h2
                  id="qr-lookup-modal-title"
                  className="text-sm font-semibold text-[#172335]"
                >
                  QR Asset Lookup
                </h2>
                <p className="mt-0.5 text-xs text-[#64748B]">
                  Enter or paste a scanned Asset ID, Serial Number, or equipment
                  QR URL to open the asset record directly.
                </p>
              </div>
              <Button
                type="button"
                variant="ghost"
                size="icon"
                className="h-7 w-7 shrink-0 text-[#64748B] hover:text-[#172335]"
                aria-label="Close QR Lookup"
                onClick={() => setQrModalOpen(false)}
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </Button>
            </div>

            <form onSubmit={handleQrLookupSubmit} className="mt-4 space-y-3">
              <div>
                <label
                  htmlFor="navbar-qr-lookup-input"
                  className="mb-1.5 block text-xs font-medium text-[#172335]"
                >
                  Asset ID or Scanned QR Value
                </label>
                <input
                  ref={qrInputRef}
                  id="navbar-qr-lookup-input"
                  type="text"
                  value={qrInput}
                  onChange={(event) => setQrInput(event.target.value)}
                  placeholder="e.g., LL-OSC-204 or https://.../equipment/..."
                  className="h-9 w-full rounded-[6px] border border-[#E1E6ED] bg-white px-3 font-mono text-sm text-[#172335] placeholder:font-sans placeholder:text-[#64748B]/75 focus:border-[#356AE6] focus:outline-none focus:ring-2 focus:ring-[#356AE6]/25"
                />
              </div>

              <div className="flex items-center justify-between gap-2 pt-1">
                <Link
                  href="/equipment"
                  onClick={() => setQrModalOpen(false)}
                  className="text-xs font-medium text-[#64748B] hover:text-[#356AE6] hover:underline"
                >
                  Browse full inventory
                </Link>
                <div className="flex items-center gap-2">
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    onClick={() => setQrModalOpen(false)}
                  >
                    Cancel
                  </Button>
                  <Button type="submit" size="sm">
                    <span>Open Asset</span>
                    <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                  </Button>
                </div>
              </div>
            </form>
          </div>
        </div>
      ) : null}

      {/* Reset Demo Confirmation Modal (Admin only) */}
      {resetModalOpen ? (
        <div
          className="fixed inset-0 z-50 flex items-start justify-center p-4 pt-20 sm:pt-24"
          role="dialog"
          aria-modal="true"
          aria-labelledby="reset-demo-modal-title"
        >
          <div
            className="fixed inset-0 bg-[#16263B]/35"
            aria-hidden="true"
            onClick={() => {
              if (!isResettingDemo) {
                setResetModalOpen(false);
                setResetError(null);
              }
            }}
          />
          <div className="relative z-10 w-full max-w-md rounded-[8px] border border-[#E1E6ED] bg-white p-5 shadow-lg">
            <div className="flex items-start justify-between gap-3">
              <div>
                <h2
                  id="reset-demo-modal-title"
                  className="text-sm font-semibold text-[#172335]"
                >
                  Reset Demo Data
                </h2>
                <p className="mt-1 text-xs leading-relaxed text-[#64748B]">
                  Restore the 10 seeded <span className="font-mono">LL-*</span>{" "}
                  laboratory assets, demo user roles, baseline borrowing
                  requests, and damage reports to their initial state. Audit log
                  entries remain intact.
                </p>
              </div>
              <Button
                type="button"
                variant="ghost"
                size="icon"
                className="h-7 w-7 shrink-0 text-[#64748B] hover:text-[#172335]"
                aria-label="Close Reset Demo dialog"
                disabled={isResettingDemo}
                onClick={() => {
                  setResetModalOpen(false);
                  setResetError(null);
                }}
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </Button>
            </div>

            {resetError ? (
              <div
                role="alert"
                className="mt-3 rounded-[6px] border border-[#C44747]/30 bg-[#C44747]/10 px-3 py-2 text-xs text-[#A33636]"
              >
                {resetError}
              </div>
            ) : null}

            <div className="mt-4 flex items-center justify-end gap-2">
              <Button
                type="button"
                size="sm"
                variant="outline"
                disabled={isResettingDemo}
                onClick={() => {
                  setResetModalOpen(false);
                  setResetError(null);
                }}
              >
                Cancel
              </Button>
              <Button
                type="button"
                size="sm"
                disabled={isResettingDemo}
                onClick={() => {
                  void handleConfirmDemoReset();
                }}
              >
                <RotateCcw
                  className={`h-3.5 w-3.5 ${
                    isResettingDemo ? "animate-spin" : ""
                  }`}
                  aria-hidden="true"
                />
                <span>
                  {isResettingDemo ? "Resetting..." : "Confirm Reset"}
                </span>
              </Button>
            </div>
          </div>
        </div>
      ) : null}

      {/* Deep Engineering Navy Mobile Navigation Drawer (< lg) */}
      {mobileMenuOpen ? (
        <div
          id="mobile-navigation-drawer"
          className="fixed inset-0 z-40 flex lg:hidden"
          role="dialog"
          aria-modal="true"
          aria-label="Mobile navigation"
        >
          <div
            className="fixed inset-0 bg-[#16263B]/45"
            aria-hidden="true"
            onClick={() => setMobileMenuOpen(false)}
          />
          <div className="relative z-50 flex w-64 max-w-[85vw] flex-col border-r border-[#22354F] bg-[#16263B] text-slate-200">
            <div className="flex h-14 items-center justify-between border-b border-[#22354F] px-4">
              <BrandLogo size="md" variant="dark" />
              <Button
                type="button"
                variant="ghost"
                size="icon"
                className="h-8 w-8 text-slate-300 hover:bg-[#1E324D] hover:text-white"
                aria-label="Close navigation menu"
                onClick={() => setMobileMenuOpen(false)}
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </Button>
            </div>
            <SidebarNavList
              role={role}
              counts={counts}
              onNavigate={() => setMobileMenuOpen(false)}
            />
            <div className="border-t border-[#22354F] px-3 py-3">
              <div className="flex items-center gap-2.5 rounded-[6px] bg-[#1E324D]/70 px-2.5 py-2">
                {hasClerkPublishableKey ? (
                  <UserButton />
                ) : (
                  <span
                    aria-label={userName}
                    className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-[4px] bg-[#243B59] font-mono text-[11px] font-semibold text-white"
                  >
                    {getInitials(userName)}
                  </span>
                )}
                <div className="min-w-0 flex-1">
                  <p className="truncate text-xs font-medium text-white">
                    {userName}
                  </p>
                  <p className="truncate font-mono text-[10px] uppercase tracking-wider text-slate-400">
                    {ROLE_LABELS[role]}
                  </p>
                </div>
              </div>
            </div>
          </div>
        </div>
      ) : null}
    </>
  );
}
