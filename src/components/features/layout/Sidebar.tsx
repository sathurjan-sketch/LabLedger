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
  User,
  Users,
  Wrench,
  type LucideIcon,
} from "lucide-react";
import { cn } from "@/lib/utils";

export interface NavItem {
  label: string;
  href: string;
  icon: LucideIcon;
}

export const MAIN_NAV_ITEMS: ReadonlyArray<NavItem> = [
  { label: "Dashboard", href: "/dashboard", icon: LayoutDashboard },
  { label: "Equipment", href: "/equipment", icon: Package },
  { label: "Borrowings", href: "/borrowings", icon: ArrowLeftRight },
  { label: "Maintenance", href: "/maintenance", icon: Wrench },
  { label: "Profile", href: "/profile", icon: User },
];

export const ADMIN_NAV_ITEMS: ReadonlyArray<NavItem> = [
  { label: "Users", href: "/admin/users", icon: Users },
  { label: "Categories & Locations", href: "/admin/taxonomy", icon: FolderTree },
  { label: "Audit Logs", href: "/admin/audit-logs", icon: ScrollText },
];

export function isNavItemActive(pathname: string, href: string): boolean {
  if (href === "/dashboard") {
    return pathname === "/dashboard";
  }
  return pathname === href || pathname.startsWith(`${href}/`);
}

export interface SidebarNavListProps {
  role: Role;
  onNavigate?: () => void;
}

export function SidebarNavList({ role, onNavigate }: SidebarNavListProps) {
  const pathname = usePathname();
  const isAdmin = role === "ADMIN";

  return (
    <nav aria-label="Main navigation" className="flex flex-1 flex-col gap-6 px-3 py-4">
      <div className="space-y-1">
        <p className="px-3 text-xs font-semibold uppercase tracking-wider text-slate-500">
          Workspace
        </p>
        {MAIN_NAV_ITEMS.map((item) => {
          const Icon = item.icon;
          const active = isNavItemActive(pathname, item.href);
          return (
            <Link
              key={item.href}
              href={item.href}
              onClick={onNavigate}
              aria-current={active ? "page" : undefined}
              className={cn(
                "flex items-center gap-3 rounded-md px-3 py-2 text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                active
                  ? "bg-primary/10 text-primary"
                  : "text-slate-700 hover:bg-slate-100 hover:text-slate-900"
              )}
            >
              <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>{item.label}</span>
            </Link>
          );
        })}
      </div>

      {isAdmin ? (
        <div className="space-y-1">
          <p className="px-3 text-xs font-semibold uppercase tracking-wider text-slate-500">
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
                  "flex items-center gap-3 rounded-md px-3 py-2 text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                  active
                    ? "bg-primary/10 text-primary"
                    : "text-slate-700 hover:bg-slate-100 hover:text-slate-900"
                )}
              >
                <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span>{item.label}</span>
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
}

export function Sidebar({ role }: SidebarProps) {
  return (
    <aside className="hidden w-64 shrink-0 border-r bg-white md:flex md:flex-col print:hidden">
      <div className="flex h-16 items-center gap-2 border-b px-5">
        <Link
          href="/dashboard"
          className="flex items-center gap-2 rounded-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        >
          <span className="inline-flex h-8 w-8 items-center justify-center rounded-md bg-primary text-sm font-bold text-primary-foreground">
            LL
          </span>
          <span className="text-lg font-semibold tracking-tight text-slate-900">
            LabLedger
          </span>
        </Link>
      </div>
      <SidebarNavList role={role} />
    </aside>
  );
}
