"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import type { Role } from "@prisma/client";
import {
  AlertCircle,
  ChevronLeft,
  ChevronRight,
  Download,
  Loader2,
  ScrollText,
  Search,
} from "lucide-react";
import { EmptyState } from "@/components/features/layout/EmptyState";
import { RoleBadge } from "@/components/features/layout/RoleBadge";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { Input } from "@/components/ui/input";

export interface SerializedAuditLogRow {
  id: string;
  actorId: string;
  action: string;
  entityType: string;
  entityId: string;
  metadata: unknown;
  createdAt: string;
  actor: {
    id: string;
    name: string;
    email: string;
    role: Role;
  };
}

export interface SerializedAuditLogList {
  items: SerializedAuditLogRow[];
  total: number;
  page: number;
  pageSize: number;
}

export interface AuditLogViewerProps {
  initialData: SerializedAuditLogList;
}

interface AuditLogApiResponse {
  data?: SerializedAuditLogList;
  error?: { message?: string };
}

const ENTITY_TYPES = [
  "User",
  "Category",
  "Location",
  "Equipment",
  "BorrowRequest",
  "DamageReport",
] as const;

const SELECT_CLASS_NAME =
  "flex h-9 w-full rounded-[6px] border border-[#E1E6ED] bg-white px-3 py-1 text-sm text-[#172335] focus-visible:border-[#356AE6] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#356AE6]/25";

function formatTimestamp(iso: string): string {
  return new Date(iso).toLocaleString(undefined, {
    year: "numeric",
    month: "short",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
  });
}

function formatMetadata(metadata: unknown): string {
  if (metadata === null || metadata === undefined) {
    return "—";
  }
  try {
    return JSON.stringify(metadata, null, 2);
  } catch {
    return String(metadata);
  }
}

export function AuditLogViewer({ initialData }: AuditLogViewerProps) {
  const [data, setData] = useState<SerializedAuditLogList>(initialData);
  const [entityType, setEntityType] = useState("ALL");
  const [actionFilter, setActionFilter] = useState("");
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(initialData.page);
  const [isLoading, setIsLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const lastFetchedKeyRef = useRef(
    JSON.stringify({
      entityType: "ALL",
      action: "",
      search: "",
      page: initialData.page,
    })
  );

  const fetchLogs = useCallback(
    async (
      params: {
        entityType: string;
        action: string;
        search: string;
        page: number;
      },
      signal?: AbortSignal
    ): Promise<void> => {
      setIsLoading(true);
      setErrorMessage(null);

      try {
        const query = new URLSearchParams({
          page: String(params.page),
          pageSize: String(initialData.pageSize),
        });
        if (params.entityType !== "ALL") {
          query.set("entityType", params.entityType);
        }
        if (params.action.trim()) {
          query.set("action", params.action.trim());
        }
        if (params.search.trim()) {
          query.set("search", params.search.trim());
        }

        const response = await fetch(`/api/audit-logs?${query.toString()}`, {
          cache: "no-store",
          signal,
        });
        const body = (await response.json()) as AuditLogApiResponse;

        if (!response.ok || !body.data) {
          setErrorMessage(
            body.error?.message ?? "Could not load system audit logs."
          );
          return;
        }

        setData(body.data);
      } catch (error: unknown) {
        if (error instanceof DOMException && error.name === "AbortError") {
          return;
        }
        setErrorMessage("Network error while loading audit logs.");
      } finally {
        setIsLoading(false);
      }
    },
    [initialData.pageSize]
  );

  useEffect(() => {
    const queryKey = JSON.stringify({
      entityType,
      action: actionFilter,
      search,
      page,
    });
    if (queryKey === lastFetchedKeyRef.current) {
      return;
    }

    const controller = new AbortController();
    const timer = setTimeout(() => {
      lastFetchedKeyRef.current = queryKey;
      void fetchLogs(
        { entityType, action: actionFilter, search, page },
        controller.signal
      );
    }, 250);

    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [entityType, actionFilter, search, page, fetchLogs]);

  const totalPages = Math.max(1, Math.ceil(data.total / data.pageSize));
  const hasFilters =
    entityType !== "ALL" ||
    actionFilter.trim().length > 0 ||
    search.trim().length > 0;

  function clearFilters(): void {
    setEntityType("ALL");
    setActionFilter("");
    setSearch("");
    setPage(1);
  }

  const exportQuery = new URLSearchParams();
  if (entityType !== "ALL") {
    exportQuery.set("entityType", entityType);
  }
  if (actionFilter.trim()) {
    exportQuery.set("action", actionFilter.trim());
  }
  if (search.trim()) {
    exportQuery.set("search", search.trim());
  }
  const auditExportHref = exportQuery.toString()
    ? `/api/reports/audit-logs?${exportQuery.toString()}`
    : "/api/reports/audit-logs";

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 border-b border-[#E1E6ED] pb-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-xl font-semibold tracking-tight text-[#172335]">
            Audit Logs
          </h1>
          <p className="mt-0.5 text-xs text-[#64748B]">
            Immutable, append-only record of inventory, custody, maintenance,
            and access-control operations.
          </p>
        </div>

        <Button variant="outline" size="sm" asChild>
          <a href={auditExportHref} download="labledger-audit-logs.csv">
            <Download className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Export CSV</span>
          </a>
        </Button>
      </div>

      {errorMessage ? (
        <div
          role="alert"
          className="flex items-start gap-2 rounded-md border border-destructive/30 bg-destructive/10 px-4 py-3 text-sm text-destructive"
        >
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
          <span>{errorMessage}</span>
        </div>
      ) : null}

      <Card className="bg-white">
        <CardHeader className="space-y-3">
          <div className="grid gap-3 sm:grid-cols-3">
            <div className="relative">
              <label htmlFor="audit-search" className="sr-only">
                Search actor, entity ID, or action
              </label>
              <Search
                className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400"
                aria-hidden="true"
              />
              <Input
                id="audit-search"
                type="search"
                value={search}
                placeholder="Search actor, entity ID, action..."
                className="pl-9"
                onChange={(e) => {
                  setSearch(e.target.value);
                  setPage(1);
                }}
              />
            </div>

            <div>
              <label htmlFor="audit-entity-type" className="sr-only">
                Filter by entity type
              </label>
              <select
                id="audit-entity-type"
                value={entityType}
                onChange={(e) => {
                  setEntityType(e.target.value);
                  setPage(1);
                }}
                className={SELECT_CLASS_NAME}
              >
                <option value="ALL">All Entity Types</option>
                {ENTITY_TYPES.map((type) => (
                  <option key={type} value={type}>
                    {type}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label htmlFor="audit-action" className="sr-only">
                Filter by exact action name
              </label>
              <Input
                id="audit-action"
                value={actionFilter}
                placeholder="Exact action (e.g. ISSUE_EQUIPMENT)"
                onChange={(e) => {
                  setActionFilter(e.target.value);
                  setPage(1);
                }}
              />
            </div>
          </div>

          <div className="flex items-center justify-between gap-2">
            <p className="inline-flex items-center gap-2 text-xs tabular-nums text-[#64748B]">
              {isLoading ? (
                <Loader2
                  className="h-3.5 w-3.5 animate-spin text-[#356AE6]"
                  aria-hidden="true"
                />
              ) : null}
              <span>
                {data.total} {data.total === 1 ? "entry" : "entries"}
              </span>
            </p>
            {hasFilters ? (
              <Button
                type="button"
                size="sm"
                variant="ghost"
                onClick={clearFilters}
              >
                Reset Filters
              </Button>
            ) : null}
          </div>
        </CardHeader>

        <CardContent>
          {isLoading && data.items.length === 0 ? (
            <div className="flex items-center justify-center gap-2 py-12 text-sm text-[#64748B]">
              <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
              <span>Loading audit logs...</span>
            </div>
          ) : data.items.length === 0 ? (
            <EmptyState
              icon={<ScrollText className="h-6 w-6" aria-hidden="true" />}
              title="No audit log entries found"
              description={
                hasFilters
                  ? "No audit entries match the current filters."
                  : "Critical system activity will be recorded here automatically."
              }
              action={
                hasFilters ? (
                  <Button
                    type="button"
                    variant="outline"
                    onClick={clearFilters}
                  >
                    Clear Filters
                  </Button>
                ) : undefined
              }
            />
          ) : (
            <div
              aria-busy={isLoading}
              className={`space-y-4 transition-opacity duration-150 ${isLoading ? "pointer-events-none opacity-60" : "opacity-100"}`}
            >
              <div className="overflow-x-auto rounded-[8px] border border-[#E1E6ED]">
                <table className="w-full min-w-[840px] border-collapse text-left text-sm">
                  <thead>
                    <tr className="border-b border-[#E1E6ED] bg-[#F8FAFC] text-[11px] font-semibold uppercase tracking-wider text-[#64748B]">
                      <th className="min-w-[160px] px-3 py-2.5">Timestamp</th>
                      <th className="min-w-[185px] px-3 py-2.5">Actor</th>
                      <th className="min-w-[165px] px-3 py-2.5">Action</th>
                      <th className="min-w-[155px] px-3 py-2.5">Entity</th>
                      <th className="min-w-[210px] px-3 py-2.5">Metadata</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#E1E6ED]/80 bg-white">
                    {data.items.map((log) => (
                      <tr
                        key={log.id}
                        className="align-top transition-colors duration-150 hover:bg-[#F8FAFC]"
                      >
                        <td className="whitespace-nowrap px-3 py-2.5 font-mono text-xs tabular-nums text-[#64748B]">
                          {formatTimestamp(log.createdAt)}
                        </td>
                        <td className="px-3 py-2.5">
                          <div className="font-medium text-[#172335]">
                            {log.actor.name}
                          </div>
                          <div className="font-mono text-[11px] text-[#64748B]">
                            {log.actor.email}
                          </div>
                          <div className="mt-1">
                            <RoleBadge role={log.actor.role} />
                          </div>
                        </td>
                        <td className="whitespace-nowrap px-3 py-2.5">
                          <Badge
                            variant="outline"
                            className="rounded-[4px] border-[#E1E6ED] bg-[#F3F5F8] font-mono text-[11px] font-medium text-[#172335]"
                          >
                            {log.action}
                          </Badge>
                        </td>
                        <td className="px-3 py-2.5">
                          <div className="font-medium text-[#172335]">
                            {log.entityType}
                          </div>
                          <div className="font-mono text-xs text-[#64748B]">
                            {log.entityId}
                          </div>
                        </td>
                        <td className="px-3 py-2.5">
                          <pre className="max-h-32 max-w-xs overflow-auto rounded-[6px] border border-[#E1E6ED] bg-[#F8FAFC] p-2 font-mono text-xs text-[#172335]">
                            {formatMetadata(log.metadata)}
                          </pre>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              <div className="flex flex-col gap-2 border-t pt-4 text-sm text-slate-600 sm:flex-row sm:items-center sm:justify-between">
                <span>
                  Page {data.page} of {totalPages} ({data.total} total entries)
                </span>
                <div className="flex items-center gap-2">
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    disabled={data.page <= 1 || isLoading}
                    onClick={() => setPage((p) => Math.max(1, p - 1))}
                  >
                    <ChevronLeft className="h-4 w-4" aria-hidden="true" />
                    <span>Previous</span>
                  </Button>
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    disabled={data.page >= totalPages || isLoading}
                    onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                  >
                    <span>Next</span>
                    <ChevronRight className="h-4 w-4" aria-hidden="true" />
                  </Button>
                </div>
              </div>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
