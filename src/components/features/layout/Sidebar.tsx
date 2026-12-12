"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { UserButton } from "@clerk/nextjs";
import type { Role } from "@prisma/client";
import {
  ArrowLeftRight,
  FolderTree,
  LayoutDashboard,
  Package,
  ScrollText,
  User,
  Users,
  Wrench,
  type LucideIcon,
} from "lucide-react";
import { BrandLogo } from "@/components/features/layout/BrandLogo";
import { RoleBadge } from "@/components/features/layout/RoleBadge";
import { cn } from "@/lib/utils";

export interface NavItem {
  label: string;
  href: string;
  icon: LucideIcon;
  badgeKey?: "borrowings" | "maintenance";
}

export interface SidebarCounts {
  borrowings?: number;
  maintenance?: number;
}

export const MAIN_NAV_ITEMS: ReadonlyArray<NavItem> = [
  { label: "Dashboard", href: "/dashboard", icon: LayoutDashboard },
  { label: "Equipment Inventory", href: "/equipment", icon: Package },
  {
    label: "Borrowing & Loans",
    href: "/borrowings",
    icon: ArrowLeftRight,
    badgeKey: "borrowings",
  },
  {
    label: "Maintenance & Damage",
    href: "/maintenance",
    icon: Wrench,
    badgeKey: "maintenance",
  },
  { label: "Profile", href: "/profile", icon: User },
];

export const ADMIN_NAV_ITEMS: ReadonlyArray<NavItem> = [
  { label: "Users", href: "/admin/users", icon: Users },
  {
    label: "Categories & Locations",
    href: "/admin/taxonomy",
    icon: FolderTree,
  },
  { label: "Audit Logs", href: "/admin/audit-logs", icon: ScrollText },
];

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

export function isNavItemActive(pathname: string, href: string): boolean {
  if (href === "/dashboard") {
    return pathname === "/dashboard";
  }
  return pathname === href || pathname.startsWith(`${href}/`);
}

export interface SidebarNavListProps {
  role: Role;
  counts?: SidebarCounts;
  onNavigate?: () => void;
}

export function SidebarNavList({
  role,
  counts,
  onNavigate,
}: SidebarNavListProps) {
  const pathname = usePathname();
  const isAdmin = role === "ADMIN";

  return (
    <nav
      aria-label="Main navigation"
      className="flex flex-1 flex-col gap-6 overflow-y-auto px-3 py-4"
    >
      <div className="space-y-1">
        <p className="px-3 pb-1 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
          Workspace
        </p>
        {MAIN_NAV_ITEMS.map((item) => {
          const Icon = item.icon;
          const active = isNavItemActive(pathname, item.href);
          const count = item.badgeKey ? counts?.[item.badgeKey] : undefined;

          return (
            <Link
              key={item.href}
              href={item.href}
              onClick={onNavigate}
              aria-current={active ? "page" : undefined}
              className={cn(
                "flex items-center justify-between gap-2 rounded-xl px-3 py-2 text-sm transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                active
                  ? "bg-[#e1ecf8] font-semibold text-slate-900 shadow-sm"
                  : "font-medium text-slate-600 hover:bg-white/80 hover:text-slate-900"
              )}
            >
              <span className="flex min-w-0 items-center gap-2.5">
                <Icon
                  className={cn(
                    "h-4 w-4 shrink-0",
                    active ? "text-[#0284c7]" : "text-slate-400"
                  )}
                  aria-hidden="true"
                />
                <span className="truncate">{item.label}</span>
              </span>
              {typeof count === "number" && count > 0 ? (
                <span
                  className={cn(
                    "inline-flex min-w-5 items-center justify-center rounded-full px-1.5 py-0.5 text-[11px] font-semibold tabular-nums",
                    active
                      ? "bg-white text-[#0284c7]"
                      : "bg-[#dce9f8] text-[#1d4ed8]"
                  )}
                >
                  {count}
                </span>
              ) : null}
            </Link>
          );
        })}
      </div>

      {isAdmin ? (
        <div className="space-y-1">
          <p className="px-3 pb-1 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
            Administration
          </p>
          {ADMIN_NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = isNavItemActive(pathname, item.href);
            return (
              <Link
                key={item.href}
                href={item.href}
                onClick={onNavigate}
                aria-current={active ? "page" : undefined}
                className={cn(
                  "flex items-center gap-2.5 rounded-xl px-3 py-2 text-sm transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                  active
                    ? "bg-[#e1ecf8] font-semibold text-slate-900 shadow-sm"
                    : "font-medium text-slate-600 hover:bg-white/80 hover:text-slate-900"
                )}
              >
                <Icon
                  className={cn(
                    "h-4 w-4 shrink-0",
                    active ? "text-[#0284c7]" : "text-slate-400"
                  )}
                  aria-hidden="true"
                />
                <span className="truncate">{item.label}</span>
              </Link>
            );
          })}
        </div>
      ) : null}
    </nav>
  );
}

export interface SidebarProps {
  role: Role;
  userName?: string;
  counts?: SidebarCounts;
}

export function Sidebar({ role, userName, counts }: SidebarProps) {
  return (
    <aside className="hidden w-64 shrink-0 border-r border-slate-200/80 bg-[#f5f8fc] md:flex md:flex-col print:hidden">
      <div className="flex h-16 items-center border-b border-slate-200/70 px-5">
        <Link
          href="/dashboard"
          className="rounded-xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        >
          <BrandLogo size="md" />
        </Link>
      </div>

      <SidebarNavList role={role} counts={counts} />

      {userName ? (
        <div className="border-t border-slate-200/70 p-3">
          <div className="flex items-center gap-2.5 rounded-xl border border-slate-200/80 bg-white/90 px-3 py-2.5 shadow-sm">
            {hasClerkPublishableKey ? (
              <UserButton />
            ) : (
              <span
                aria-label={userName}
                className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-sky-100 text-xs font-semibold text-sky-800"
              >
                {getInitials(userName)}
              </span>
            )}
            <div className="min-w-0 flex-1">
              <p className="truncate text-xs font-semibold text-slate-900">
                {userName}
              </p>
              <div className="mt-1">
                <RoleBadge role={role} className="px-2 py-0 text-[10px]" />
              </div>
            </div>
          </div>
        </div>
      ) : null}
    </aside>
  );
}
