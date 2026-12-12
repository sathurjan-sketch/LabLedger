"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import type { Role } from "@prisma/client";
import {
  AlertCircle,
  Ban,
  CheckCircle2,
  Loader2,
  RefreshCw,
  Search,
  Users,
} from "lucide-react";
import { EmptyState } from "@/components/features/layout/EmptyState";
import { RoleBadge } from "@/components/features/layout/RoleBadge";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";

export interface AdminUserRow {
  id: string;
  email: string;
  name: string;
  role: Role;
  isActive: boolean;
  createdAt: string;
}

export interface UserRoleTableProps {
  initialUsers: AdminUserRow[];
  currentUserId: string;
}

type RoleFilter = "ALL" | Role;
type StatusFilter = "ALL" | "ACTIVE" | "INACTIVE";

interface UsersApiResponse {
  data?: AdminUserRow[];
  error?: { message?: string };
}

interface UpdateUserApiResponse {
  data?: AdminUserRow;
  error?: { message?: string };
}

const ROLE_OPTIONS: ReadonlyArray<{ value: Role; label: string }> = [
  { value: "STUDENT", label: "Student" },
  { value: "LAB_ASSISTANT", label: "Lab Assistant" },
  { value: "ADMIN", label: "Admin" },
];

export function UserRoleTable({
  initialUsers,
  currentUserId,
}: UserRoleTableProps) {
  const router = useRouter();
  const [users, setUsers] = useState<AdminUserRow[]>(initialUsers);
  const [search, setSearch] = useState("");
  const [roleFilter, setRoleFilter] = useState<RoleFilter>("ALL");
  const [statusFilter, setStatusFilter] = useState<StatusFilter>("ALL");
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [pendingUserIds, setPendingUserIds] = useState<ReadonlySet<string>>(
    () => new Set()
  );
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const refreshAbortRef = useRef<AbortController | null>(null);

  useEffect(() => {
    return () => {
      refreshAbortRef.current?.abort();
    };
  }, []);

  const filteredUsers = useMemo(() => {
    const query = search.trim().toLowerCase();
    return users.filter((user) => {
      if (roleFilter !== "ALL" && user.role !== roleFilter) {
        return false;
      }
      if (statusFilter === "ACTIVE" && !user.isActive) {
        return false;
      }
      if (statusFilter === "INACTIVE" && user.isActive) {
        return false;
      }
      if (query.length > 0) {
        const matchesName = user.name.toLowerCase().includes(query);
        const matchesEmail = user.email.toLowerCase().includes(query);
        if (!matchesName && !matchesEmail) {
          return false;
        }
      }
      return true;
    });
  }, [users, search, roleFilter, statusFilter]);

  const hasActiveFilters =
    search.trim().length > 0 || roleFilter !== "ALL" || statusFilter !== "ALL";

  function clearFilters(): void {
    setSearch("");
    setRoleFilter("ALL");
    setStatusFilter("ALL");
  }

  async function refreshUsers(): Promise<void> {
    refreshAbortRef.current?.abort();
    const controller = new AbortController();
    refreshAbortRef.current = controller;

    setIsRefreshing(true);
    setErrorMessage(null);
    try {
      const response = await fetch("/api/users", {
        cache: "no-store",
        signal: controller.signal,
      });
      const body = (await response.json()) as UsersApiResponse;
      if (!response.ok || !body.data) {
        setErrorMessage(
          body.error?.message ?? "Failed to refresh users list."
        );
        return;
      }
      setUsers(body.data);
    } catch (error: unknown) {
      if (error instanceof DOMException && error.name === "AbortError") {
        return;
      }
      setErrorMessage("Network error while refreshing users.");
    } finally {
      setIsRefreshing(false);
    }
  }

  async function patchUser(
    targetUser: AdminUserRow,
    payload: { role?: Role; isActive?: boolean }
  ): Promise<void> {
    if (targetUser.id === currentUserId) {
      return;
    }

    setErrorMessage(null);
    setStatusMessage(null);
    setPendingUserIds((prev) => {
      const next = new Set(prev);
      next.add(targetUser.id);
      return next;
    });

    try {
      const response = await fetch(`/api/users/${targetUser.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const body = (await response.json()) as UpdateUserApiResponse;

      if (!response.ok || !body.data) {
        setErrorMessage(
          body.error?.message ?? "Could not update user account."
        );
        return;
      }

      const updatedUser = body.data;
      setUsers((prev) =>
        prev.map((row) => (row.id === updatedUser.id ? updatedUser : row))
      );
      setStatusMessage(`Updated ${updatedUser.name}'s account settings.`);
      router.refresh();
    } catch {
      setErrorMessage("Network error while updating user account.");
    } finally {
      setPendingUserIds((prev) => {
        const next = new Set(prev);
        next.delete(targetUser.id);
        return next;
      });
    }
  }

  return (
    <Card className="bg-white">
      <CardHeader className="space-y-4">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <CardTitle className="text-lg">
            Registered Users ({filteredUsers.length})
          </CardTitle>
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={refreshUsers}
            disabled={isRefreshing}
          >
            <RefreshCw
              className={`h-4 w-4 ${isRefreshing ? "animate-spin" : ""}`}
              aria-hidden="true"
            />
            <span>{isRefreshing ? "Refreshing..." : "Refresh"}</span>
          </Button>
        </div>

        <div className="grid gap-3 sm:grid-cols-3">
          <div className="relative">
            <label htmlFor="user-search" className="sr-only">
              Search users by name or email
            </label>
            <Search
              className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400"
              aria-hidden="true"
            />
            <Input
              id="user-search"
              type="search"
              placeholder="Search name or email..."
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              className="pl-9"
            />
          </div>

          <div>
            <label htmlFor="user-role-filter" className="sr-only">
              Filter by role
            </label>
            <select
              id="user-role-filter"
              value={roleFilter}
              onChange={(event) =>
                setRoleFilter(event.target.value as RoleFilter)
              }
              className="flex h-9 w-full rounded-md border border-input bg-background px-3 py-1 text-sm shadow-sm focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring"
            >
              <option value="ALL">All Roles</option>
              <option value="STUDENT">Student</option>
              <option value="LAB_ASSISTANT">Lab Assistant</option>
              <option value="ADMIN">Admin</option>
            </select>
          </div>

          <div>
            <label htmlFor="user-status-filter" className="sr-only">
              Filter by account status
            </label>
            <select
              id="user-status-filter"
              value={statusFilter}
              onChange={(event) =>
                setStatusFilter(event.target.value as StatusFilter)
              }
              className="flex h-9 w-full rounded-md border border-input bg-background px-3 py-1 text-sm shadow-sm focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring"
            >
              <option value="ALL">All Statuses</option>
              <option value="ACTIVE">Active</option>
              <option value="INACTIVE">Inactive</option>
            </select>
          </div>
        </div>

        {errorMessage ? (
          <div
            role="alert"
            className="flex items-start gap-2 rounded-md border border-destructive/30 bg-destructive/10 px-3 py-2 text-sm text-destructive"
          >
            <AlertCircle
              className="mt-0.5 h-4 w-4 shrink-0"
              aria-hidden="true"
            />
            <span>{errorMessage}</span>
          </div>
        ) : null}

        {statusMessage ? (
          <div
            role="status"
            className="flex items-start gap-2 rounded-md border border-emerald-300 bg-emerald-50 px-3 py-2 text-sm text-emerald-900"
          >
            <CheckCircle2
              className="mt-0.5 h-4 w-4 shrink-0"
              aria-hidden="true"
            />
            <span>{statusMessage}</span>
          </div>
        ) : null}
      </CardHeader>

      <CardContent>
        {isRefreshing ? (
          <div
            role="status"
            aria-label="Loading users"
            className="flex items-center justify-center gap-2 py-12 text-sm text-slate-600"
          >
            <Loader2 className="h-5 w-5 animate-spin" aria-hidden="true" />
            <span>Loading users...</span>
          </div>
        ) : filteredUsers.length === 0 ? (
          <EmptyState
            icon={<Users className="h-6 w-6" aria-hidden="true" />}
            title={
              hasActiveFilters
                ? "No users match your filters"
                : "No users found"
            }
            description={
              hasActiveFilters
                ? "Try adjusting your search query, role filter, or account status filter."
                : "Users will appear here automatically after they sign in with Clerk."
            }
            action={
              hasActiveFilters ? (
                <Button type="button" variant="outline" onClick={clearFilters}>
                  Clear Filters
                </Button>
              ) : undefined
            }
          />
        ) : (
          <div className="overflow-x-auto rounded-md border border-slate-200">
            <table className="w-full border-collapse text-left text-sm">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                  <th scope="col" className="px-3 py-2.5">
                    User
                  </th>
                  <th scope="col" className="px-3 py-2.5">
                    Role
                  </th>
                  <th scope="col" className="px-3 py-2.5">
                    Status
                  </th>
                  <th scope="col" className="px-3 py-2.5 text-right">
                    Actions
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200/70 bg-white">
                {filteredUsers.map((user) => {
                  const isSelf = user.id === currentUserId;
                  const isSaving = pendingUserIds.has(user.id);
                  const controlsDisabled = isSelf || isSaving;

                  return (
                    <tr key={user.id} className="hover:bg-slate-50/80">
                      <td className="px-3 py-2.5">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-medium text-slate-900">
                            {user.name}
                          </span>
                          {isSelf ? (
                            <Badge variant="secondary" className="rounded-md text-xs">
                              You
                            </Badge>
                          ) : null}
                        </div>
                        <p className="text-xs text-slate-500">{user.email}</p>
                      </td>

                      <td className="px-3 py-2.5">
                        <div className="flex flex-wrap items-center gap-2">
                          <RoleBadge role={user.role} />
                          <select
                            aria-label={`Change role for ${user.name}`}
                            value={user.role}
                            disabled={controlsDisabled}
                            onChange={(event) => {
                              const nextRole = event.target.value as Role;
                              if (nextRole !== user.role) {
                                void patchUser(user, { role: nextRole });
                              }
                            }}
                            className="h-8 rounded-md border border-slate-200 bg-white px-2 text-xs text-slate-800 focus-visible:border-blue-700 focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-blue-700 disabled:cursor-not-allowed disabled:opacity-50"
                          >
                            {ROLE_OPTIONS.map((option) => (
                              <option key={option.value} value={option.value}>
                                {option.label}
                              </option>
                            ))}
                          </select>
                        </div>
                      </td>

                      <td className="px-3 py-2.5">
                        {user.isActive ? (
                          <Badge
                            variant="outline"
                            className="inline-flex items-center gap-1 rounded-md border-emerald-200 bg-emerald-50 px-2 py-0.5 text-xs font-medium text-emerald-800"
                          >
                            <CheckCircle2
                              className="h-3 w-3"
                              aria-hidden="true"
                            />
                            <span>Active</span>
                          </Badge>
                        ) : (
                          <Badge
                            variant="outline"
                            className="inline-flex items-center gap-1 rounded-md border-red-200 bg-red-50 px-2 py-0.5 text-xs font-medium text-red-800"
                          >
                            <Ban className="h-3 w-3" aria-hidden="true" />
                            <span>Inactive</span>
                          </Badge>
                        )}
                      </td>

                      <td className="px-3 py-2.5 text-right">
                        {isSelf ? (
                          <span className="text-xs text-slate-500">
                            Self-modification disabled
                          </span>
                        ) : (
                          <Button
                            type="button"
                            size="sm"
                            variant={user.isActive ? "destructive" : "outline"}
                            disabled={controlsDisabled}
                            onClick={() =>
                              void patchUser(user, {
                                isActive: !user.isActive,
                              })
                            }
                          >
                            {isSaving ? (
                              <>
                                <Loader2
                                  className="h-3.5 w-3.5 animate-spin"
                                  aria-hidden="true"
                                />
                                <span>Updating...</span>
                              </>
                            ) : user.isActive ? (
                              <span>Deactivate</span>
                            ) : (
                              <span>Reactivate</span>
                            )}
                          </Button>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
