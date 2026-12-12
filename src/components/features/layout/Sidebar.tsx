"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import type { Role } from "@prisma/client";
import {
  ArrowLeftRight,
  FolderTree,
  LayoutDashboard,
  Package,
  ScrollText,
  Settings,
  Users,
  Wrench,
  type LucideIcon,
} from "lucide-react";
import { BrandLogo } from "@/components/features/layout/BrandLogo";
import { cn } from "@/lib/utils";

export interface NavItem {
  label: string;
  href: string;
  icon: LucideIcon;
  badgeKey?: "borrowings" | "maintenance";
  adminOnly?: boolean;
}

export interface SidebarCounts {
  borrowings?: number;
  maintenance?: number;
}

export const MAIN_NAV_ITEMS: ReadonlyArray<NavItem> = [
  { label: "Overview", href: "/dashboard", icon: LayoutDashboard },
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
  {
    label: "Categories & Locations",
    href: "/admin/taxonomy",
    icon: FolderTree,
    adminOnly: true,
  },
];

export const ADMIN_NAV_ITEMS: ReadonlyArray<NavItem> = [
  { label: "Users", href: "/admin/users", icon: Users, adminOnly: true },
  {
    label: "Audit Logs",
    href: "/admin/audit-logs",
    icon: ScrollText,
    adminOnly: true,
  },
  { label: "Settings", href: "/profile", icon: Settings },
];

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

  const workspaceItems = MAIN_NAV_ITEMS.filter(
    (item) => !item.adminOnly || isAdmin
  );
  const administrationItems = ADMIN_NAV_ITEMS.filter(
    (item) => !item.adminOnly || isAdmin
  );

  return (
    <nav
      aria-label="Main navigation"
      className="flex flex-1 flex-col gap-6 overflow-y-auto px-3 py-4"
    >
      <div className="space-y-0.5">
        <p className="px-2.5 pb-1.5 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
          Workspace
        </p>
        {workspaceItems.map((item) => {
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
                "flex items-center justify-between gap-2 rounded-r-md border-l-2 px-2.5 py-2 text-sm transition-colors focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-blue-700",
                active
                  ? "border-blue-700 bg-slate-100 font-medium text-blue-700"
                  : "border-transparent font-normal text-slate-600 hover:bg-slate-50 hover:text-slate-900"
              )}
            >
              <span className="flex min-w-0 items-center gap-2.5">
                <Icon
                  className={cn(
                    "h-4 w-4 shrink-0 stroke-[1.75]",
                    active ? "text-blue-700" : "text-slate-400"
                  )}
                  aria-hidden="true"
                />
                <span className="truncate">{item.label}</span>
              </span>
              {typeof count === "number" && count > 0 ? (
                <span
                  className={cn(
                    "inline-flex min-w-[20px] items-center justify-center rounded border px-1.5 py-0.5 font-mono text-[11px] font-medium tabular-nums",
                    active
                      ? "border-blue-200 bg-white text-blue-700"
                      : "border-slate-200 bg-slate-50 text-slate-600"
                  )}
                >
                  {count}
                </span>
              ) : null}
            </Link>
          );
        })}
      </div>

      <div className="space-y-0.5">
        <p className="px-2.5 pb-1.5 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
          Administration
        </p>
        {administrationItems.map((item) => {
          const Icon = item.icon;
          const active = isNavItemActive(pathname, item.href);

          return (
            <Link
              key={item.href}
              href={item.href}
              onClick={onNavigate}
              aria-current={active ? "page" : undefined}
              className={cn(
                "flex items-center gap-2.5 rounded-r-md border-l-2 px-2.5 py-2 text-sm transition-colors focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-blue-700",
                active
                  ? "border-blue-700 bg-slate-100 font-medium text-blue-700"
                  : "border-transparent font-normal text-slate-600 hover:bg-slate-50 hover:text-slate-900"
              )}
            >
              <Icon
                className={cn(
                  "h-4 w-4 shrink-0 stroke-[1.75]",
                  active ? "text-blue-700" : "text-slate-400"
                )}
                aria-hidden="true"
              />
              <span className="truncate">{item.label}</span>
            </Link>
          );
        })}
      </div>
    </nav>
  );
}

export interface SidebarProps {
  role: Role;
  counts?: SidebarCounts;
}

export function Sidebar({ role, counts }: SidebarProps) {
  return (
    <aside className="hidden w-60 shrink-0 border-r border-slate-200 bg-white lg:flex lg:flex-col print:hidden">
      <div className="flex h-14 items-center border-b border-slate-200 px-4">
        <Link
          href="/dashboard"
          className="rounded-md focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-blue-700"
        >
          <BrandLogo size="md" />
        </Link>
      </div>

      <SidebarNavList role={role} counts={counts} />
    </aside>
  );
}
