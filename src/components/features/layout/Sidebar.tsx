"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import type { Role } from "@prisma/client";
import {
  ArrowLeftRight,
  FolderTree,
  LayoutDashboard,
  Package,
  PanelLeftClose,
  PanelLeftOpen,
  ScrollText,
  Settings,
  Users,
  Wrench,
  type LucideIcon,
} from "lucide-react";
import { AccountMenu } from "@/components/features/layout/AccountMenu";
import { BrandLogo } from "@/components/features/layout/BrandLogo";
import { cn } from "@/lib/utils";

export const SIDEBAR_COLLAPSED_STORAGE_KEY = "labledger.sidebar.collapsed";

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

const ROLE_LABELS: Readonly<Record<Role, string>> = {
  STUDENT: "Student",
  LAB_ASSISTANT: "Lab Assistant",
  ADMIN: "Administrator",
};

export function isNavItemActive(pathname: string, href: string): boolean {
  if (href === "/dashboard") {
    return pathname === "/dashboard";
  }
  return pathname === href || pathname.startsWith(`${href}/`);
}

export function isEditableTarget(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) {
    return false;
  }
  const tag = target.tagName.toUpperCase();
  return (
    tag === "INPUT" ||
    tag === "TEXTAREA" ||
    tag === "SELECT" ||
    target.isContentEditable
  );
}

export interface SidebarNavListProps {
  role: Role;
  counts?: SidebarCounts;
  collapsed?: boolean;
  onNavigate?: () => void;
}

export function SidebarNavList({
  role,
  counts,
  collapsed = false,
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
      className={cn(
        "flex flex-1 flex-col overflow-y-auto py-4",
        collapsed ? "gap-3 px-1.5" : "gap-6 px-3"
      )}
    >
      <div className="space-y-0.5">
        {!collapsed ? (
          <p className="px-2.5 pb-1.5 font-mono text-[10px] font-medium uppercase tracking-[0.12em] text-slate-400">
            Workspace
          </p>
        ) : null}
        {workspaceItems.map((item) => {
          const Icon = item.icon;
          const active = isNavItemActive(pathname, item.href);
          const count = item.badgeKey ? counts?.[item.badgeKey] : undefined;
          const hasCount = typeof count === "number" && count > 0;

          if (collapsed) {
            return (
              <Link
                key={item.href}
                href={item.href}
                prefetch={false}
                onMouseEnter={() => handlePrefetch(item.href)}
                onFocus={() => handlePrefetch(item.href)}
                onClick={onNavigate}
                aria-current={active ? "page" : undefined}
                aria-label={item.label}
                title={item.label}
                className={cn(
                  "flex items-center justify-center rounded-r-[6px] border-l-2 py-2.5 transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#356AE6]/50",
                  active
                    ? "border-[#356AE6] bg-[#243B59] text-white"
                    : "border-transparent text-slate-300 hover:bg-[#1E324D] hover:text-white"
                )}
              >
                <span className="relative inline-flex items-center justify-center">
                  <Icon
                    className={cn(
                      "h-4 w-4 shrink-0 stroke-[1.75]",
                      active ? "text-[#7AA4FF]" : "text-slate-400"
                    )}
                    aria-hidden="true"
                  />
                  {hasCount ? (
                    <span
                      aria-hidden="true"
                      className="absolute -right-1 -top-1 h-2 w-2 rounded-full bg-[#356AE6] ring-2 ring-[#16263B]"
                    />
                  ) : null}
                </span>
              </Link>
            );
          }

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
              {hasCount ? (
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
        {collapsed ? (
          <div className="my-1 border-t border-[#22354F]" role="separator" />
        ) : (
          <p className="px-2.5 pb-1.5 font-mono text-[10px] font-medium uppercase tracking-[0.12em] text-slate-400">
            Administration
          </p>
        )}
        {administrationItems.map((item) => {
          const Icon = item.icon;
          const active = isNavItemActive(pathname, item.href);

          if (collapsed) {
            return (
              <Link
                key={item.href}
                href={item.href}
                prefetch={false}
                onMouseEnter={() => handlePrefetch(item.href)}
                onFocus={() => handlePrefetch(item.href)}
                onClick={onNavigate}
                aria-current={active ? "page" : undefined}
                aria-label={item.label}
                title={item.label}
                className={cn(
                  "flex items-center justify-center rounded-r-[6px] border-l-2 py-2.5 transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#356AE6]/50",
                  active
                    ? "border-[#356AE6] bg-[#243B59] text-white"
                    : "border-transparent text-slate-300 hover:bg-[#1E324D] hover:text-white"
                )}
              >
                <Icon
                  className={cn(
                    "h-4 w-4 shrink-0 stroke-[1.75]",
                    active ? "text-[#7AA4FF]" : "text-slate-400"
                  )}
                  aria-hidden="true"
                />
              </Link>
            );
          }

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
  userEmail?: string;
  counts?: SidebarCounts;
}

export function Sidebar({ role, userName, userEmail, counts }: SidebarProps) {
  const router = useRouter();
  const [isCollapsed, setIsCollapsed] = useState(false);

  useEffect(() => {
    try {
      const stored = window.localStorage.getItem(SIDEBAR_COLLAPSED_STORAGE_KEY);
      if (stored === "true") {
        setIsCollapsed(true);
      }
    } catch {
      // Ignore storage access failures
    }
  }, []);

  const toggleCollapsed = useCallback(() => {
    setIsCollapsed((prev) => {
      const next = !prev;
      try {
        window.localStorage.setItem(
          SIDEBAR_COLLAPSED_STORAGE_KEY,
          String(next)
        );
      } catch {
        // Ignore storage access failures
      }
      return next;
    });
  }, []);

  useEffect(() => {
    function handleKeyDown(event: KeyboardEvent) {
      if (
        !(event.ctrlKey || event.metaKey) ||
        event.altKey ||
        event.shiftKey ||
        event.key.toLowerCase() !== "b"
      ) {
        return;
      }

      if (isEditableTarget(event.target)) {
        return;
      }

      event.preventDefault();
      toggleCollapsed();
    }

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [toggleCollapsed]);

  return (
    <aside
      className={cn(
        "hidden shrink-0 border-r border-[#22354F] bg-[#16263B] text-slate-200 transition-[width] duration-200 ease-in-out lg:flex lg:flex-col print:hidden",
        isCollapsed ? "w-16" : "w-60"
      )}
    >
      {isCollapsed ? (
        <div className="flex flex-col items-center justify-center gap-1.5 border-b border-[#22354F] px-2 py-2.5">
          <Link
            href="/dashboard"
            prefetch={false}
            aria-label="LabLedger Dashboard"
            title="LabLedger"
            onMouseEnter={() => router.prefetch("/dashboard")}
            onFocus={() => router.prefetch("/dashboard")}
            className="rounded-[6px] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#356AE6]/50"
          >
            <BrandLogo variant="dark" collapsed={true} />
          </Link>
          <button
            type="button"
            aria-expanded={false}
            aria-label="Expand sidebar"
            title="Expand sidebar (Ctrl+B)"
            onClick={toggleCollapsed}
            className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-[6px] text-slate-400 transition-colors hover:bg-[#1E324D] hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#356AE6]/50"
          >
            <PanelLeftOpen
              className="h-4 w-4 stroke-[1.75]"
              aria-hidden="true"
            />
          </button>
        </div>
      ) : (
        <div className="flex h-14 items-center justify-between gap-2 border-b border-[#22354F] px-4">
          <Link
            href="/dashboard"
            prefetch={false}
            onMouseEnter={() => router.prefetch("/dashboard")}
            onFocus={() => router.prefetch("/dashboard")}
            className="min-w-0 rounded-[6px] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#356AE6]/50"
          >
            <BrandLogo size="md" variant="dark" collapsed={false} />
          </Link>
          <button
            type="button"
            aria-expanded={true}
            aria-label="Collapse sidebar"
            title="Collapse sidebar (Ctrl+B)"
            onClick={toggleCollapsed}
            className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-[6px] text-slate-400 transition-colors hover:bg-[#1E324D] hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#356AE6]/50"
          >
            <PanelLeftClose
              className="h-4 w-4 stroke-[1.75]"
              aria-hidden="true"
            />
          </button>
        </div>
      )}

      <SidebarNavList
        role={role}
        counts={counts}
        collapsed={isCollapsed}
      />

      {userName ? (
        isCollapsed ? (
          <div className="border-t border-[#22354F] px-2 py-3">
            <div
              title={`${userName} · ${ROLE_LABELS[role]}`}
              className="flex items-center justify-center rounded-[6px] bg-[#1E324D]/70 p-2"
            >
              <AccountMenu
                userName={userName}
                userEmail={userEmail}
                align="left"
                direction="up"
                variant="dark"
              />
            </div>
          </div>
        ) : (
          <div className="border-t border-[#22354F] px-3 py-3">
            <div className="flex items-center gap-2.5 rounded-[6px] bg-[#1E324D]/70 px-2.5 py-2">
              <AccountMenu
                userName={userName}
                userEmail={userEmail}
                align="left"
                direction="up"
                variant="dark"
              />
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
        )
      ) : null}
    </aside>
  );
}
