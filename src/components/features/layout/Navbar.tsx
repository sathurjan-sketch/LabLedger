"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { UserButton } from "@clerk/nextjs";
import type { Role } from "@prisma/client";
import { ArrowRight, Menu, Plus, QrCode, Search, X } from "lucide-react";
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

  // Handle full QR URLs such as https://host/equipment/<id> or /equipment/<id>
  const pathMatch = trimmed.match(EQUIPMENT_PATH_PATTERN);
  if (pathMatch?.[1] && pathMatch[1] !== "new") {
    return `/equipment/${encodeURIComponent(pathMatch[1])}`;
  }

  // Handle direct CUID equipment record IDs
  if (CUID_PATTERN.test(trimmed)) {
    return `/equipment/${encodeURIComponent(trimmed)}`;
  }

  // Otherwise search inventory by Asset ID, model name, or serial number
  return `/equipment?search=${encodeURIComponent(trimmed)}`;
}

export function Navbar({ userName, role, counts }: NavbarProps) {
  const pathname = usePathname();
  const router = useRouter();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [qrModalOpen, setQrModalOpen] = useState(false);
  const [quickQuery, setQuickQuery] = useState("");
  const [qrInput, setQrInput] = useState("");
  const searchInputRef = useRef<HTMLInputElement>(null);
  const qrInputRef = useRef<HTMLInputElement>(null);

  const isStaff = role === "LAB_ASSISTANT" || role === "ADMIN";
  const sectionLabel = getSectionLabel(pathname);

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
  }, [mobileMenuOpen, qrModalOpen]);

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
      <header className="sticky top-0 z-30 flex h-14 items-center justify-between gap-3 border-b border-slate-200 bg-white px-4 sm:px-6 print:hidden">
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
            className="rounded-md focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-blue-700 lg:hidden"
          >
            <BrandLogo size="sm" />
          </Link>

          <nav
            aria-label="Breadcrumb"
            className="hidden items-center gap-2 text-sm lg:flex"
          >
            <Link
              href="/dashboard"
              className="text-slate-500 transition-colors hover:text-slate-900"
            >
              LabLedger
            </Link>
            <span className="text-slate-300" aria-hidden="true">
              /
            </span>
            <span className="truncate font-medium text-slate-900">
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
              className="pointer-events-none absolute left-2.5 top-1/2 h-4 w-4 -translate-y-1/2 stroke-[1.75] text-slate-400"
              aria-hidden="true"
            />
            <input
              ref={searchInputRef}
              type="search"
              value={quickQuery}
              onChange={(event) => setQuickQuery(event.target.value)}
              placeholder="Search by Asset ID, model, or serial..."
              aria-label="Search by Asset ID, model, or serial"
              className="h-8 w-full rounded-md border border-slate-200 bg-slate-50 pl-8 pr-11 text-sm text-slate-900 placeholder:text-slate-400 transition-colors focus:border-blue-700 focus:bg-white focus:outline-none focus:ring-1 focus:ring-blue-700"
            />
            <kbd
              aria-hidden="true"
              className="pointer-events-none absolute right-2 top-1/2 -translate-y-1/2 rounded border border-slate-200 bg-white px-1.5 py-0.5 font-mono text-[10px] font-medium text-slate-400"
            >
              ⌘K
            </kbd>
          </div>
        </form>

        <div className="flex items-center gap-2">
          <Button
            type="button"
            size="sm"
            variant="outline"
            className="h-8 rounded-md border-slate-200 bg-white px-2.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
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
              className="h-8 rounded-md bg-blue-700 px-3 text-xs font-medium text-white hover:bg-blue-800"
              asChild
            >
              <Link href="/equipment?create=1">
                <Plus className="h-3.5 w-3.5 stroke-[1.75]" aria-hidden="true" />
                <span className="hidden sm:inline">Add Equipment</span>
              </Link>
            </Button>
          ) : null}

          <div className="ml-1 flex items-center gap-2.5 border-l border-slate-200 pl-3">
            <div className="hidden text-right xl:block">
              <p className="max-w-[140px] truncate text-xs font-medium leading-tight text-slate-900">
                {userName}
              </p>
            </div>
            <RoleBadge role={role} className="hidden sm:inline-flex" />
            {hasClerkPublishableKey ? (
              <UserButton />
            ) : (
              <span
                aria-label={userName}
                className="inline-flex h-7 w-7 items-center justify-center rounded-md border border-slate-200 bg-slate-100 text-xs font-semibold text-slate-700"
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
            className="fixed inset-0 bg-slate-900/30"
            aria-hidden="true"
            onClick={() => setQrModalOpen(false)}
          />
          <div className="relative z-10 w-full max-w-md rounded-lg border border-slate-200 bg-white p-5 shadow-lg">
            <div className="flex items-start justify-between gap-3">
              <div>
                <h2
                  id="qr-lookup-modal-title"
                  className="text-sm font-semibold text-slate-900"
                >
                  QR Asset Lookup
                </h2>
                <p className="mt-0.5 text-xs text-slate-500">
                  Enter or paste a scanned Asset ID, Serial Number, or equipment
                  QR URL to open the asset record directly.
                </p>
              </div>
              <Button
                type="button"
                variant="ghost"
                size="icon"
                className="h-7 w-7 shrink-0 text-slate-400 hover:text-slate-700"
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
                  className="mb-1.5 block text-xs font-medium text-slate-700"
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
                  className="h-9 w-full rounded-md border border-slate-200 bg-white px-3 font-mono text-sm text-slate-900 placeholder:font-sans placeholder:text-slate-400 focus:border-blue-700 focus:outline-none focus:ring-1 focus:ring-blue-700"
                />
              </div>

              <div className="flex items-center justify-between gap-2 pt-1">
                <Link
                  href="/equipment"
                  onClick={() => setQrModalOpen(false)}
                  className="text-xs font-medium text-slate-600 hover:text-blue-700 hover:underline"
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

      {/* Mobile Navigation Drawer (< lg) */}
      {mobileMenuOpen ? (
        <div
          id="mobile-navigation-drawer"
          className="fixed inset-0 z-40 flex lg:hidden"
          role="dialog"
          aria-modal="true"
          aria-label="Mobile navigation"
        >
          <div
            className="fixed inset-0 bg-slate-900/35"
            aria-hidden="true"
            onClick={() => setMobileMenuOpen(false)}
          />
          <div className="relative z-50 flex w-64 max-w-[85vw] flex-col border-r border-slate-200 bg-white">
            <div className="flex h-14 items-center justify-between border-b border-slate-200 px-4">
              <BrandLogo size="md" />
              <Button
                type="button"
                variant="ghost"
                size="icon"
                className="h-8 w-8"
                aria-label="Close navigation menu"
                onClick={() => setMobileMenuOpen(false)}
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </Button>
            </div>
            <div className="border-b border-slate-200 bg-slate-50 px-4 py-2.5 sm:hidden">
              <p className="truncate text-xs font-medium text-slate-900">
                {userName}
              </p>
              <div className="mt-1">
                <RoleBadge role={role} />
              </div>
            </div>
            <SidebarNavList
              role={role}
              counts={counts}
              onNavigate={() => setMobileMenuOpen(false)}
            />
          </div>
        </div>
      ) : null}
    </>
  );
}
