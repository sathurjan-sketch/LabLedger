"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { UserButton } from "@clerk/nextjs";
import type { Role } from "@prisma/client";
import {
  Menu,
  Plus,
  QrCode,
  ScrollText,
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
  if (pathname === "/dashboard") return "Dashboard";
  if (pathname === "/equipment") return "Equipment Inventory";
  if (pathname.startsWith("/equipment/")) return "Equipment Details";
  if (pathname.startsWith("/borrowings")) return "Borrowing & Loans";
  if (pathname.startsWith("/maintenance")) return "Maintenance & Damage";
  if (pathname.startsWith("/profile")) return "Profile";
  if (pathname.startsWith("/admin/users")) return "User Access";
  if (pathname.startsWith("/admin/taxonomy")) return "Categories & Locations";
  if (pathname.startsWith("/admin/audit-logs")) return "Audit Logs";
  return "Workspace";
}

export function Navbar({ userName, role, counts }: NavbarProps) {
  const pathname = usePathname();
  const router = useRouter();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [quickQuery, setQuickQuery] = useState("");
  const searchInputRef = useRef<HTMLInputElement>(null);

  const isStaff = role === "LAB_ASSISTANT" || role === "ADMIN";
  const isAdmin = role === "ADMIN";
  const sectionLabel = getSectionLabel(pathname);

  useEffect(() => {
    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape" && mobileMenuOpen) {
        setMobileMenuOpen(false);
      }
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "k") {
        event.preventDefault();
        searchInputRef.current?.focus();
      }
    }
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [mobileMenuOpen]);

  function handleQuickSearch(event: FormEvent<HTMLFormElement>): void {
    event.preventDefault();
    const trimmed = quickQuery.trim();
    if (!trimmed) {
      router.push("/equipment");
      return;
    }
    router.push(`/equipment?search=${encodeURIComponent(trimmed)}`);
  }

  return (
    <>
      <header className="sticky top-0 z-30 flex h-16 items-center justify-between gap-3 border-b border-slate-200/80 bg-white/90 px-4 backdrop-blur-md sm:px-6 print:hidden">
        <div className="flex min-w-0 items-center gap-3">
          <Button
            type="button"
            variant="ghost"
            size="icon"
            className="md:hidden"
            aria-label={
              mobileMenuOpen ? "Close navigation menu" : "Open navigation menu"
            }
            aria-expanded={mobileMenuOpen}
            aria-controls="mobile-navigation-drawer"
            onClick={() => setMobileMenuOpen((prev) => !prev)}
          >
            {mobileMenuOpen ? (
              <X className="h-5 w-5" aria-hidden="true" />
            ) : (
              <Menu className="h-5 w-5" aria-hidden="true" />
            )}
          </Button>

          <Link
            href="/dashboard"
            className="rounded-xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring md:hidden"
          >
            <BrandLogo size="sm" />
          </Link>

          <div className="hidden items-center gap-2 text-sm md:flex">
            <span className="text-slate-500">LabLedger</span>
            <span className="text-slate-300" aria-hidden="true">
              /
            </span>
            <span className="truncate font-semibold text-slate-900">
              {sectionLabel}
            </span>
          </div>
        </div>

        <form
          onSubmit={handleQuickSearch}
          role="search"
          aria-label="Quick equipment search"
          className="hidden max-w-sm flex-1 lg:flex"
        >
          <div className="relative w-full">
            <Search
              className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400"
              aria-hidden="true"
            />
            <input
              ref={searchInputRef}
              type="search"
              value={quickQuery}
              onChange={(event) => setQuickQuery(event.target.value)}
              placeholder="Search assets, QR tags, serials..."
              aria-label="Search assets, QR tags, serials"
              className="h-9 w-full rounded-xl border border-slate-200/90 bg-slate-50/80 pl-9 pr-12 text-sm text-slate-900 placeholder:text-slate-400 focus:border-sky-300 focus:bg-white focus:outline-none focus:ring-2 focus:ring-sky-500/20"
            />
            <kbd
              aria-hidden="true"
              className="pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2 rounded border border-slate-200 bg-white px-1.5 py-0.5 font-mono text-[10px] font-medium text-slate-400"
            >
              ⌘K
            </kbd>
          </div>
        </form>

        <div className="flex items-center gap-2">
          {isStaff ? (
            <Button
              size="sm"
              className="hidden rounded-xl bg-[#4f8ff7] text-white shadow-sm hover:bg-[#3b7ef2] xl:inline-flex"
              asChild
            >
              <Link href="/equipment?create=1">
                <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Add Equipment</span>
              </Link>
            </Button>
          ) : null}

          <Button
            size="sm"
            variant="outline"
            className="hidden rounded-xl border-slate-200/90 bg-white text-slate-700 hover:bg-slate-50 lg:inline-flex"
            asChild
          >
            <Link href="/equipment">
              <QrCode className="h-3.5 w-3.5" aria-hidden="true" />
              <span>QR Lookup</span>
            </Link>
          </Button>

          {isAdmin ? (
            <Button
              size="sm"
              variant="outline"
              className="hidden rounded-xl border-slate-200/90 bg-white text-slate-700 hover:bg-slate-50 xl:inline-flex"
              asChild
            >
              <Link href="/admin/audit-logs">
                <ScrollText className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Audit Log</span>
              </Link>
            </Button>
          ) : null}

          <span className="hidden items-center gap-1.5 rounded-full border border-emerald-200/80 bg-[#eefaf4] px-2.5 py-1 text-[11px] font-medium text-[#0f7a53] 2xl:inline-flex">
            <span
              className="h-1.5 w-1.5 rounded-full bg-[#10b981]"
              aria-hidden="true"
            />
            <span>All systems nominal</span>
          </span>

          <div className="flex items-center gap-2.5 pl-1">
            <RoleBadge role={role} className="hidden sm:inline-flex" />
            {hasClerkPublishableKey ? (
              <UserButton />
            ) : (
              <span
                aria-label={userName}
                className="inline-flex h-8 w-8 items-center justify-center rounded-full bg-sky-100 text-xs font-semibold text-sky-800"
              >
                {getInitials(userName)}
              </span>
            )}
          </div>
        </div>
      </header>

      {mobileMenuOpen ? (
        <div
          id="mobile-navigation-drawer"
          className="fixed inset-0 z-40 flex md:hidden"
          role="dialog"
          aria-modal="true"
          aria-label="Mobile navigation"
        >
          <div
            className="fixed inset-0 bg-slate-900/40 backdrop-blur-sm"
            aria-hidden="true"
            onClick={() => setMobileMenuOpen(false)}
          />
          <div className="relative z-50 flex w-72 max-w-[85vw] flex-col bg-[#f5f8fc] shadow-xl">
            <div className="flex h-16 items-center justify-between border-b border-slate-200/80 px-4">
              <BrandLogo size="md" />
              <Button
                type="button"
                variant="ghost"
                size="icon"
                aria-label="Close navigation menu"
                onClick={() => setMobileMenuOpen(false)}
              >
                <X className="h-5 w-5" aria-hidden="true" />
              </Button>
            </div>
            <div className="border-b border-slate-200/80 bg-white/80 px-4 py-3 sm:hidden">
              <p className="text-sm font-medium text-slate-900">{userName}</p>
              <div className="mt-1.5">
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
