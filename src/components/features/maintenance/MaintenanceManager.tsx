"use client";

import {
  useCallback,
  useEffect,
  useRef,
  useState,
  useTransition,
} from "react";
import dynamic from "next/dynamic";
import Link from "next/link";
import { useRouter } from "next/navigation";
import type { DamageStatus, EquipmentStatus, Role } from "@prisma/client";
import {
  AlertCircle,
  AlertTriangle,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Loader2,
  Plus,
  ShieldCheck,
  Wrench,
  X,
} from "lucide-react";
import { EquipmentStatusBadge } from "@/components/features/equipment/EquipmentStatusBadge";
import { EmptyState } from "@/components/features/layout/EmptyState";
import type { MaintenanceEquipmentOption } from "@/components/features/maintenance/DamageReportForm";

const DamageReportForm = dynamic(
  () =>
    import("@/components/features/maintenance/DamageReportForm").then(
      (mod) => mod.DamageReportForm
    ),
  {
    loading: () => (
      <div
        role="status"
        aria-label="Loading damage report form"
        className="flex items-center gap-2 py-6 text-sm text-[#64748B]"
      >
        <Loader2
          className="h-4 w-4 animate-spin text-[#356AE6]"
          aria-hidden="true"
        />
        <span>Loading form...</span>
      </div>
    ),
  }
);
import { DamageStatusBadge } from "@/components/features/maintenance/DamageStatusBadge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";

export interface DamageReportRowDto {
  id: string;
  equipmentId: string;
  reportedById: string;
  verifiedById: string | null;
  description: string;
  status: DamageStatus;
  repairNotes: string | null;
  resolvedAt: string | null;
  createdAt: string;
  equipment: {
    id: string;
    assetCode: string;
    name: string;
    status: EquipmentStatus;
    categoryName: string;
    locationName: string;
  };
  reportedBy: {
    id: string;
    name: string;
    email: string;
  };
  verifiedBy: {
    id: string;
    name: string;
    email: string;
  } | null;
}

export interface SerializedDamageReportList {
  items: DamageReportRowDto[];
  total: number;
  page: number;
  pageSize: number;
}

export interface MaintenanceManagerProps {
  initialData: SerializedDamageReportList;
  equipmentList: ReadonlyArray<MaintenanceEquipmentOption>;
  userRole: Role;
  defaultEquipmentId?: string;
}

type StatusFilter = "ALL" | DamageStatus;
type VerifyTargetStatus = "DAMAGED" | "IN_MAINTENANCE";

interface RawDamageReportApiItem {
  id: string;
  equipmentId: string;
  reportedById: string;
  verifiedById: string | null;
  description: string;
  status: DamageStatus;
  repairNotes: string | null;
  resolvedAt: string | null;
  createdAt: string;
  equipment: {
    id: string;
    assetCode: string;
    name: string;
    status: EquipmentStatus;
    category: { name: string };
    location: { name: string };
  };
  reportedBy: {
    id: string;
    name: string;
    email: string;
  };
  verifiedBy: {
    id: string;
    name: string;
    email: string;
  } | null;
}

interface DamageListApiResponse {
  data?: {
    items: RawDamageReportApiItem[];
    total: number;
    page: number;
    pageSize: number;
  };
  error?: { message?: string };
}

interface DamageActionApiResponse {
  data?: RawDamageReportApiItem;
  error?: { message?: string };
}

const STATUS_FILTER_OPTIONS: ReadonlyArray<{
  value: StatusFilter;
  label: string;
}> = [
  { value: "ALL", label: "All Reports" },
  { value: "PENDING_VERIFICATION", label: "Pending Verification" },
  { value: "VERIFIED", label: "Verified" },
  { value: "IN_REPAIR", label: "In Repair" },
  { value: "RESOLVED", label: "Resolved" },
];

function formatDateTime(iso: string): string {
  return new Date(iso).toLocaleString(undefined, {
    year: "numeric",
    month: "short",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

function mapRawReport(item: RawDamageReportApiItem): DamageReportRowDto {
  return {
    id: item.id,
    equipmentId: item.equipmentId,
    reportedById: item.reportedById,
    verifiedById: item.verifiedById,
    description: item.description,
    status: item.status,
    repairNotes: item.repairNotes,
    resolvedAt: item.resolvedAt,
    createdAt: item.createdAt,
    equipment: {
      id: item.equipment.id,
      assetCode: item.equipment.assetCode,
      name: item.equipment.name,
      status: item.equipment.status,
      categoryName: item.equipment.category.name,
      locationName: item.equipment.location.name,
    },
    reportedBy: item.reportedBy,
    verifiedBy: item.verifiedBy,
  };
}

export function MaintenanceManager({
  initialData,
  equipmentList,
  userRole,
  defaultEquipmentId,
}: MaintenanceManagerProps) {
  const router = useRouter();
  const isStaff = userRole === "LAB_ASSISTANT" || userRole === "ADMIN";

  const [reports, setReports] = useState<DamageReportRowDto[]>(
    initialData.items
  );
  const [total, setTotal] = useState(initialData.total);
  const [page, setPage] = useState(initialData.page);
  const pageSize = initialData.pageSize;

  const [statusFilter, setStatusFilter] = useState<StatusFilter>("ALL");
  const [isLoading, setIsLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [feedbackMessage, setFeedbackMessage] = useState<string | null>(null);

  const [showReportForm, setShowReportForm] = useState(
    Boolean(defaultEquipmentId)
  );
  const [, startTransition] = useTransition();

  // Active verify/update panel state
  const [verifyingId, setVerifyingId] = useState<string | null>(null);
  const [verifyTargetStatus, setVerifyTargetStatus] =
    useState<VerifyTargetStatus>("DAMAGED");
  const [verifyNotes, setVerifyNotes] = useState("");

  // Active resolve panel state
  const [resolvingId, setResolvingId] = useState<string | null>(null);
  const [resolveNotes, setResolveNotes] = useState("");

  const [pendingActionId, setPendingActionId] = useState<string | null>(null);
  const lastFetchedKeyRef = useRef(
    JSON.stringify({ page: initialData.page, status: "ALL" })
  );

  const fetchReports = useCallback(
    async (
      targetPage: number,
      targetStatus: StatusFilter,
      signal?: AbortSignal
    ): Promise<void> => {
      setIsLoading(true);
      setErrorMessage(null);

      try {
        const params = new URLSearchParams({
          page: String(targetPage),
          pageSize: String(pageSize),
        });
        if (targetStatus !== "ALL") {
          params.set("status", targetStatus);
        }

        const response = await fetch(`/api/damage-reports?${params.toString()}`, {
          cache: "no-store",
          signal,
        });
        const body = (await response.json()) as DamageListApiResponse;

        if (!response.ok || !body.data) {
          setErrorMessage(
            body.error?.message ?? "Could not load damage reports."
          );
          return;
        }

        setReports(body.data.items.map(mapRawReport));
        setTotal(body.data.total);
        setPage(body.data.page);
      } catch (error: unknown) {
        if (error instanceof DOMException && error.name === "AbortError") {
          return;
        }
        setErrorMessage("Network error while loading damage reports.");
      } finally {
        setIsLoading(false);
      }
    },
    [pageSize]
  );

  useEffect(() => {
    const queryKey = JSON.stringify({ page, status: statusFilter });
    if (queryKey === lastFetchedKeyRef.current) {
      return;
    }

    const controller = new AbortController();
    lastFetchedKeyRef.current = queryKey;
    void fetchReports(page, statusFilter, controller.signal);

    return () => {
      controller.abort();
    };
  }, [fetchReports, page, statusFilter]);

  async function handleVerifySubmit(reportId: string): Promise<void> {
    setErrorMessage(null);
    setFeedbackMessage(null);
    setPendingActionId(reportId);

    try {
      const response = await fetch(`/api/damage-reports/${reportId}/verify`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          targetStatus: verifyTargetStatus,
          repairNotes: verifyNotes.trim() || undefined,
        }),
      });
      const body = (await response.json()) as DamageActionApiResponse;

      if (!response.ok || !body.data) {
        setErrorMessage(
          body.error?.message ?? "Could not verify damage report."
        );
        return;
      }

      setVerifyingId(null);
      setVerifyNotes("");
      setFeedbackMessage(
        verifyTargetStatus === "IN_MAINTENANCE"
          ? "Report updated to In Repair and equipment marked In Maintenance."
          : "Report verified and equipment marked Damaged."
      );
      await fetchReports(page, statusFilter);
      router.refresh();
    } catch {
      setErrorMessage("Network error while verifying damage report.");
    } finally {
      setPendingActionId(null);
    }
  }

  async function handleResolveSubmit(reportId: string): Promise<void> {
    const trimmedNotes = resolveNotes.trim();
    if (trimmedNotes.length < 2) {
      setErrorMessage("Repair notes must be at least 2 characters to resolve.");
      return;
    }

    setErrorMessage(null);
    setFeedbackMessage(null);
    setPendingActionId(reportId);

    try {
      const response = await fetch(`/api/damage-reports/${reportId}/resolve`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ repairNotes: trimmedNotes }),
      });
      const body = (await response.json()) as DamageActionApiResponse;

      if (!response.ok || !body.data) {
        setErrorMessage(
          body.error?.message ?? "Could not resolve damage report."
        );
        return;
      }

      setResolvingId(null);
      setResolveNotes("");
      setFeedbackMessage(
        "Damage report resolved and equipment availability updated."
      );
      await fetchReports(page, statusFilter);
      router.refresh();
    } catch {
      setErrorMessage("Network error while resolving damage report.");
    } finally {
      setPendingActionId(null);
    }
  }

  const totalPages = Math.max(1, Math.ceil(total / pageSize));

  return (
    <div className="space-y-6">
      <section className="flex flex-col gap-3 border-b border-[#E1E6ED] pb-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-xl font-semibold tracking-tight text-[#172335]">
            Maintenance &amp; Damage
          </h1>
          <p className="mt-0.5 text-xs text-[#64748B]">
            {isStaff
              ? "Review fault submissions, update Verification Status and Maintenance Status, and restore repaired assets."
              : "Report damaged laboratory instruments and monitor Verification Status and repair progress."}
          </p>
        </div>

        <Button
          type="button"
          size="sm"
          onClick={() => {
            startTransition(() => {
              setShowReportForm((prev) => !prev);
              setErrorMessage(null);
              setFeedbackMessage(null);
            });
          }}
        >
          {showReportForm ? (
            <>
              <X className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Close Form</span>
            </>
          ) : (
            <>
              <Plus className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Report Damage</span>
            </>
          )}
        </Button>
      </section>

      {showReportForm ? (
        <Card className="bg-white">
          <CardHeader>
            <CardTitle className="text-lg">Submit a Damage Report</CardTitle>
            <CardDescription>
              {isStaff
                ? "Staff submissions are verified immediately and mark available items as Damaged."
                : "Student reports enter Pending Verification until reviewed by a Lab Assistant."}
            </CardDescription>
          </CardHeader>
          <CardContent>
            <DamageReportForm
              equipmentList={equipmentList}
              defaultEquipmentId={defaultEquipmentId}
              onCancel={() => setShowReportForm(false)}
              onSuccess={() => {
                setShowReportForm(false);
                setFeedbackMessage(
                  isStaff
                    ? "Damage report recorded and verified."
                    : "Damage report submitted for staff verification."
                );
                setPage(1);
                void fetchReports(1, statusFilter);
                router.refresh();
              }}
            />
          </CardContent>
        </Card>
      ) : null}

      {errorMessage ? (
        <div
          role="alert"
          className="flex items-start gap-2 rounded-[6px] border border-[#C44747]/30 bg-[#C44747]/10 px-4 py-3 text-sm text-[#C44747]"
        >
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
          <span>{errorMessage}</span>
        </div>
      ) : null}

      {feedbackMessage ? (
        <div
          role="status"
          className="flex items-start gap-2 rounded-[6px] border border-[#16835D]/30 bg-[#16835D]/10 px-4 py-3 text-sm text-[#16835D]"
        >
          <CheckCircle2
            className="mt-0.5 h-4 w-4 shrink-0"
            aria-hidden="true"
          />
          <span>{feedbackMessage}</span>
        </div>
      ) : null}

      <div className="flex flex-wrap items-center justify-between gap-2">
        <div
          role="tablist"
          aria-label="Filter damage reports by status"
          className="flex flex-wrap gap-2"
        >
          {STATUS_FILTER_OPTIONS.map((option) => {
            const active = statusFilter === option.value;
            return (
              <Button
                key={option.value}
                type="button"
                role="tab"
                aria-selected={active}
                size="sm"
                variant={active ? "default" : "outline"}
                onClick={() => {
                  startTransition(() => {
                    setStatusFilter(option.value);
                    setPage(1);
                  });
                }}
              >
                {option.label}
              </Button>
            );
          })}
        </div>
        {isLoading ? (
          <span
            role="status"
            className="inline-flex items-center gap-1.5 text-xs text-[#64748B]"
          >
            <Loader2
              className="h-3.5 w-3.5 animate-spin text-[#356AE6]"
              aria-hidden="true"
            />
            <span>Updating...</span>
          </span>
        ) : null}
      </div>

      {isLoading && reports.length === 0 ? (
        <Card className="bg-white">
          <CardContent className="flex items-center justify-center gap-2 py-12 text-sm text-[#64748B]">
            <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
            <span>Loading damage reports...</span>
          </CardContent>
        </Card>
      ) : reports.length === 0 ? (
        <EmptyState
          icon={<Wrench className="h-6 w-6" aria-hidden="true" />}
          title="No damage reports found"
          description={
            statusFilter === "ALL"
              ? "No equipment faults have been reported yet."
              : "No damage reports match the selected status filter."
          }
          action={
            statusFilter !== "ALL" ? (
              <Button
                type="button"
                variant="outline"
                onClick={() => {
                  setStatusFilter("ALL");
                  setPage(1);
                }}
              >
                Show All Reports
              </Button>
            ) : undefined
          }
        />
      ) : (
        <div
          aria-busy={isLoading}
          className={`space-y-4 transition-opacity duration-150 ${isLoading ? "pointer-events-none opacity-60" : "opacity-100"}`}
        >
          {reports.map((report) => {
            const isOpen = report.status !== "RESOLVED";
            const isVerifying = verifyingId === report.id;
            const isResolving = resolvingId === report.id;
            const isBusy = pendingActionId === report.id;

            return (
              <Card key={report.id} className="bg-white">
                <CardContent className="space-y-3 p-4">
                  <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                    <div className="space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <Link
                          href={`/equipment/${report.equipment.id}`}
                          prefetch={false}
                          className="font-mono text-xs font-medium text-[#356AE6] hover:underline"
                        >
                          {report.equipment.assetCode}
                        </Link>
                        <Link
                          href={`/equipment/${report.equipment.id}`}
                          prefetch={false}
                          className="text-sm font-semibold text-[#172335] hover:text-[#356AE6] hover:underline"
                        >
                          {report.equipment.name}
                        </Link>
                        <EquipmentStatusBadge status={report.equipment.status} />
                      </div>
                      <p className="text-xs text-[#64748B]">
                        {report.equipment.categoryName} · Laboratory Location:{" "}
                        {report.equipment.locationName} · Reported{" "}
                        <span className="font-mono">
                          {formatDateTime(report.createdAt)}
                        </span>
                        {isStaff
                          ? ` by ${report.reportedBy.name} (${report.reportedBy.email})`
                          : ""}
                      </p>
                    </div>
                    <DamageStatusBadge status={report.status} />
                  </div>

                  <div className="rounded-[6px] border border-[#E1E6ED] bg-[#F8FAFC] p-3 text-sm text-[#172335]">
                    <p className="font-mono text-[10px] font-medium uppercase tracking-wider text-[#64748B]">
                      Fault Description
                    </p>
                    <p className="mt-1 whitespace-pre-wrap">
                      {report.description}
                    </p>
                  </div>

                  {report.repairNotes ? (
                    <div className="rounded-[6px] border border-[#E1E6ED] bg-white p-3 text-sm text-[#172335]">
                      <p className="font-mono text-[10px] font-medium uppercase tracking-wider text-[#64748B]">
                        Staff Repair Notes
                        {report.verifiedBy ? ` · ${report.verifiedBy.name}` : ""}
                        {report.resolvedAt
                          ? ` · Resolved ${formatDateTime(report.resolvedAt)}`
                          : ""}
                      </p>
                      <p className="mt-1 whitespace-pre-wrap">
                        {report.repairNotes}
                      </p>
                    </div>
                  ) : null}

                  {isStaff && isOpen ? (
                    <div className="space-y-3 border-t pt-3">
                      <div className="flex flex-wrap items-center gap-2">
                        <Button
                          type="button"
                          size="sm"
                          variant="outline"
                          disabled={isBusy}
                          onClick={() => {
                            setResolvingId(null);
                            setErrorMessage(null);
                            if (isVerifying) {
                              setVerifyingId(null);
                            } else {
                              setVerifyingId(report.id);
                              setVerifyTargetStatus(
                                report.status === "VERIFIED"
                                  ? "IN_MAINTENANCE"
                                  : "DAMAGED"
                              );
                              setVerifyNotes(report.repairNotes ?? "");
                            }
                          }}
                        >
                          <AlertTriangle
                            className="h-3.5 w-3.5"
                            aria-hidden="true"
                          />
                          <span>
                            {report.status === "PENDING_VERIFICATION"
                              ? "Verify Report"
                              : "Update Repair Status"}
                          </span>
                        </Button>

                        <Button
                          type="button"
                          size="sm"
                          disabled={isBusy}
                          onClick={() => {
                            setVerifyingId(null);
                            setErrorMessage(null);
                            if (isResolving) {
                              setResolvingId(null);
                            } else {
                              setResolvingId(report.id);
                              setResolveNotes(report.repairNotes ?? "");
                            }
                          }}
                        >
                          <ShieldCheck
                            className="h-3.5 w-3.5"
                            aria-hidden="true"
                          />
                          <span>Resolve &amp; Restore</span>
                        </Button>
                      </div>

                      {isVerifying ? (
                        <div className="space-y-3 rounded-[6px] border border-[#E1E6ED] bg-[#F8FAFC] p-4">
                          <div className="grid gap-3 sm:grid-cols-2">
                            <div className="space-y-1">
                              <label
                                htmlFor={`verify-status-${report.id}`}
                                className="text-xs font-medium text-[#172335]"
                              >
                                Target Maintenance Status
                              </label>
                              <select
                                id={`verify-status-${report.id}`}
                                value={verifyTargetStatus}
                                disabled={isBusy}
                                onChange={(e) =>
                                  setVerifyTargetStatus(
                                    e.target.value as VerifyTargetStatus
                                  )
                                }
                                className="flex h-9 w-full rounded-[6px] border border-[#E1E6ED] bg-white px-3 text-sm text-[#172335] focus-visible:border-[#356AE6] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#356AE6]/25"
                              >
                                <option value="DAMAGED">
                                  Damaged (Report: Verified)
                                </option>
                                <option value="IN_MAINTENANCE">
                                  In Maintenance (Report: In Repair)
                                </option>
                              </select>
                            </div>

                            <div className="space-y-1">
                              <label
                                htmlFor={`verify-notes-${report.id}`}
                                className="text-xs font-medium text-slate-700"
                              >
                                Inspection / Repair Notes (optional)
                              </label>
                              <Input
                                id={`verify-notes-${report.id}`}
                                value={verifyNotes}
                                disabled={isBusy}
                                placeholder="Diagnostic notes..."
                                onChange={(e) => setVerifyNotes(e.target.value)}
                              />
                            </div>
                          </div>

                          <div className="flex flex-wrap gap-2">
                            <Button
                              type="button"
                              size="sm"
                              disabled={isBusy}
                              onClick={() => void handleVerifySubmit(report.id)}
                            >
                              {isBusy ? (
                                <Loader2
                                  className="h-3.5 w-3.5 animate-spin"
                                  aria-hidden="true"
                                />
                              ) : null}
                              <span>Save Verification</span>
                            </Button>
                            <Button
                              type="button"
                              size="sm"
                              variant="outline"
                              disabled={isBusy}
                              onClick={() => setVerifyingId(null)}
                            >
                              Cancel
                            </Button>
                          </div>
                        </div>
                      ) : null}

                      {isResolving ? (
                        <div className="space-y-3 rounded-[6px] border border-[#16835D]/25 bg-[#16835D]/[0.05] p-4">
                          <div className="space-y-1">
                            <label
                              htmlFor={`resolve-notes-${report.id}`}
                              className="text-xs font-medium text-slate-700"
                            >
                              Resolution &amp; Repair Notes (required)
                            </label>
                            <Input
                              id={`resolve-notes-${report.id}`}
                              value={resolveNotes}
                              disabled={isBusy}
                              placeholder="Describe repair performed and test verification..."
                              onChange={(e) => setResolveNotes(e.target.value)}
                            />
                          </div>
                          <div className="flex flex-wrap gap-2">
                            <Button
                              type="button"
                              size="sm"
                              disabled={isBusy}
                              onClick={() =>
                                void handleResolveSubmit(report.id)
                              }
                            >
                              {isBusy ? (
                                <Loader2
                                  className="h-3.5 w-3.5 animate-spin"
                                  aria-hidden="true"
                                />
                              ) : null}
                              <span>Confirm Resolution</span>
                            </Button>
                            <Button
                              type="button"
                              size="sm"
                              variant="outline"
                              disabled={isBusy}
                              onClick={() => setResolvingId(null)}
                            >
                              Cancel
                            </Button>
                          </div>
                        </div>
                      ) : null}
                    </div>
                  ) : null}
                </CardContent>
              </Card>
            );
          })}

          {totalPages > 1 ? (
            <div className="flex items-center justify-between pt-2 text-sm text-slate-600">
              <span>
                Page {page} of {totalPages} ({total} total)
              </span>
              <div className="flex items-center gap-2">
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  disabled={page <= 1 || isLoading}
                  onClick={() => setPage((p) => Math.max(1, p - 1))}
                >
                  <ChevronLeft className="h-4 w-4" aria-hidden="true" />
                  <span>Previous</span>
                </Button>
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  disabled={page >= totalPages || isLoading}
                  onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                >
                  <span>Next</span>
                  <ChevronRight className="h-4 w-4" aria-hidden="true" />
                </Button>
              </div>
            </div>
          ) : null}
        </div>
      )}
    </div>
  );
}
