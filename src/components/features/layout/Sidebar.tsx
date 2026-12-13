"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { UserButton } from "@clerk/nextjs";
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

const hasClerkPublishableKey = Boolean(
  process.env.NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY
);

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
  const router = useRouter();
  const isAdmin = role === "ADMIN";

  const handlePrefetch = (href: string): void => {
    router.prefetch(href);
  };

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
        <p className="px-2.5 pb-1.5 font-mono text-[10px] font-medium uppercase tracking-[0.12em] text-slate-400">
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
              prefetch={false}
              onMouseEnter={() => handlePrefetch(item.href)}
              onFocus={() => handlePrefetch(item.href)}
              onClick={onNavigate}
              aria-current={active ? "page" : undefined}
              className={cn(
                "flex items-center justify-between gap-2 rounded-r-[6px] border-l-2 px-2.5 py-2 text-sm transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#356AE6]/50",
                active
                  ? "border-[#356AE6] bg-[#243B59] font-medium text-white"
                  : "border-transparent font-normal text-slate-300 hover:bg-[#1E324D] hover:text-white"
              )}
            >
              <span className="flex min-w-0 items-center gap-2.5">
                <Icon
                  className={cn(
                    "h-4 w-4 shrink-0 stroke-[1.75]",
                    active ? "text-[#7AA4FF]" : "text-slate-400"
                  )}
                  aria-hidden="true"
                />
                <span className="truncate">{item.label}</span>
              </span>
              {typeof count === "number" && count > 0 ? (
                <span
                  className={cn(
                    "inline-flex min-w-[20px] items-center justify-center rounded-[4px] border px-1.5 py-0.5 font-mono text-[10px] font-medium tabular-nums",
                    active
                      ? "border-[#356AE6]/50 bg-[#356AE6]/25 text-white"
                      : "border-[#2B4363] bg-[#1E324D] text-slate-200"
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
        <p className="px-2.5 pb-1.5 font-mono text-[10px] font-medium uppercase tracking-[0.12em] text-slate-400">
          Administration
        </p>
        {administrationItems.map((item) => {
          const Icon = item.icon;
          const active = isNavItemActive(pathname, item.href);

          return (
            <Link
              key={item.href}
              href={item.href}
              prefetch={false}
              onMouseEnter={() => handlePrefetch(item.href)}
              onFocus={() => handlePrefetch(item.href)}
              onClick={onNavigate}
              aria-current={active ? "page" : undefined}
              className={cn(
                "flex items-center gap-2.5 rounded-r-[6px] border-l-2 px-2.5 py-2 text-sm transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#356AE6]/50",
                active
                  ? "border-[#356AE6] bg-[#243B59] font-medium text-white"
                  : "border-transparent font-normal text-slate-300 hover:bg-[#1E324D] hover:text-white"
              )}
            >
              <Icon
                className={cn(
                  "h-4 w-4 shrink-0 stroke-[1.75]",
                  active ? "text-[#7AA4FF]" : "text-slate-400"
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
  userName?: string;
  counts?: SidebarCounts;
}

export function Sidebar({ role, userName, counts }: SidebarProps) {
  const router = useRouter();

  return (
    <aside className="hidden w-60 shrink-0 border-r border-[#22354F] bg-[#16263B] text-slate-200 lg:flex lg:flex-col print:hidden">
      <div className="flex h-14 items-center border-b border-[#22354F] px-4">
        <Link
          href="/dashboard"
          prefetch={false}
          onMouseEnter={() => router.prefetch("/dashboard")}
          onFocus={() => router.prefetch("/dashboard")}
          className="rounded-[6px] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#356AE6]/50"
        >
          <BrandLogo size="md" variant="dark" />
        </Link>
      </div>

      <SidebarNavList role={role} counts={counts} />

      {userName ? (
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
      ) : null}
    </aside>
  );
}
