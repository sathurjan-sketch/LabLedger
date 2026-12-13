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
import type { BorrowStatus, ReturnCondition, Role } from "@prisma/client";
import {
  AlertCircle,
  ArrowLeftRight,
  Ban,
  Check,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Download,
  Loader2,
  PackageCheck,
  Plus,
  Send,
  X,
} from "lucide-react";
import type { AvailableEquipmentOption } from "@/components/features/borrowings/BorrowRequestForm";

const BorrowRequestForm = dynamic(
  () =>
    import("@/components/features/borrowings/BorrowRequestForm").then(
      (mod) => mod.BorrowRequestForm
    ),
  {
    loading: () => (
      <div
        role="status"
        aria-label="Loading borrow request form"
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
import { BorrowStatusBadge } from "@/components/features/borrowings/BorrowStatusBadge";
import { EmptyState } from "@/components/features/layout/EmptyState";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";

export interface BorrowRequestRowDto {
  id: string;
  equipmentId: string;
  studentId: string;
  status: BorrowStatus;
  purpose: string | null;
  dueDate: string;
  issuedAt: string | null;
  returnedAt: string | null;
  returnCondition: ReturnCondition | null;
  returnNotes: string | null;
  rejectionReason: string | null;
  createdAt: string;
  equipment: {
    id: string;
    assetCode: string;
    name: string;
    categoryName: string;
    locationName: string;
  };
  student: {
    id: string;
    name: string;
    email: string;
  };
}

export interface SerializedBorrowList {
  items: BorrowRequestRowDto[];
  total: number;
  page: number;
  pageSize: number;
}

export interface BorrowingManagerProps {
  initialData: SerializedBorrowList;
  availableEquipment: ReadonlyArray<AvailableEquipmentOption>;
  currentUserId: string;
  userRole: Role;
  defaultEquipmentId?: string;
}

type StatusFilter = "ALL" | BorrowStatus;

interface RawBorrowApiItem {
  id: string;
  equipmentId: string;
  studentId: string;
  status: BorrowStatus;
  purpose: string | null;
  dueDate: string;
  issuedAt: string | null;
  returnedAt: string | null;
  returnCondition: ReturnCondition | null;
  returnNotes: string | null;
  rejectionReason: string | null;
  createdAt: string;
  equipment: {
    id: string;
    assetCode: string;
    name: string;
    category: { name: string };
    location: { name: string };
  };
  student: {
    id: string;
    name: string;
    email: string;
  };
}

interface BorrowListApiResponse {
  data?: {
    items: RawBorrowApiItem[];
    total: number;
    page: number;
    pageSize: number;
  };
  error?: { message?: string };
}

interface ActionApiResponse {
  data?: RawBorrowApiItem;
  error?: { message?: string };
}

function mapRawBorrowItem(item: RawBorrowApiItem): BorrowRequestRowDto {
  return {
    id: item.id,
    equipmentId: item.equipmentId,
    studentId: item.studentId,
    status: item.status,
    purpose: item.purpose,
    dueDate: item.dueDate,
    issuedAt: item.issuedAt,
    returnedAt: item.returnedAt,
    returnCondition: item.returnCondition,
    returnNotes: item.returnNotes,
    rejectionReason: item.rejectionReason,
    createdAt: item.createdAt,
    equipment: {
      id: item.equipment.id,
      assetCode: item.equipment.assetCode,
      name: item.equipment.name,
      categoryName: item.equipment.category.name,
      locationName: item.equipment.location.name,
    },
    student: {
      id: item.student.id,
      name: item.student.name,
      email: item.student.email,
    },
  };
}

function formatDateTime(iso: string): string {
  return new Date(iso).toLocaleString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
    hour: "numeric",
    minute: "2-digit",
  });
}

const SELECT_CLASS_NAME =
  "flex h-9 rounded-[6px] border border-[#E1E6ED] bg-white px-3 py-1 text-sm text-[#172335] focus-visible:border-[#356AE6] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#356AE6]/25";

export function BorrowingManager({
  initialData,
  availableEquipment,
  currentUserId,
  userRole,
  defaultEquipmentId,
}: BorrowingManagerProps) {
  const router = useRouter();
  const isStaff = userRole === "LAB_ASSISTANT" || userRole === "ADMIN";

  const [data, setData] = useState<SerializedBorrowList>(initialData);
  const [statusFilter, setStatusFilter] = useState<StatusFilter>("ALL");
  const [overdueOnly, setOverdueOnly] = useState(false);
  const [page, setPage] = useState(initialData.page);
  const [isLoading, setIsLoading] = useState(false);
  const [showRequestForm, setShowRequestForm] = useState(
    Boolean(defaultEquipmentId)
  );
  const [, startTransition] = useTransition();
  const [busyId, setBusyId] = useState<string | null>(null);
  const [rejectingId, setRejectingId] = useState<string | null>(null);
  const [rejectionReason, setRejectionReason] = useState("");
  const [returningId, setReturningId] = useState<string | null>(null);
  const [returnCondition, setReturnCondition] =
    useState<ReturnCondition>("GOOD");
  const [returnNotes, setReturnNotes] = useState("");
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const lastFetchedKeyRef = useRef(
    JSON.stringify({
      status: "ALL",
      overdueOnly: false,
      page: initialData.page,
    })
  );

  const fetchBorrowings = useCallback(
    async (
      params: { status: StatusFilter; overdueOnly: boolean; page: number },
      signal?: AbortSignal
    ): Promise<void> => {
      setIsLoading(true);
      setErrorMessage(null);

      try {
        const query = new URLSearchParams();
        if (params.overdueOnly) {
          query.set("overdueOnly", "true");
        } else if (params.status !== "ALL") {
          query.set("status", params.status);
        }
        query.set("page", String(params.page));
        query.set("pageSize", String(initialData.pageSize));

        const response = await fetch(`/api/borrowings?${query.toString()}`, {
          cache: "no-store",
          signal,
        });
        const body = (await response.json()) as BorrowListApiResponse;

        if (!response.ok || !body.data) {
          setErrorMessage(
            body.error?.message ?? "Failed to load borrow requests."
          );
          return;
        }

        setData({
          items: body.data.items.map(mapRawBorrowItem),
          total: body.data.total,
          page: body.data.page,
          pageSize: body.data.pageSize,
        });
      } catch (error: unknown) {
        if (error instanceof DOMException && error.name === "AbortError") {
          return;
        }
        setErrorMessage("Network error while loading borrow requests.");
      } finally {
        setIsLoading(false);
      }
    },
    [initialData.pageSize]
  );

  useEffect(() => {
    const queryKey = JSON.stringify({
      status: statusFilter,
      overdueOnly,
      page,
    });
    if (queryKey === lastFetchedKeyRef.current) {
      return;
    }

    const controller = new AbortController();
    lastFetchedKeyRef.current = queryKey;
    void fetchBorrowings({ status: statusFilter, overdueOnly, page }, controller.signal);

    return () => {
      controller.abort();
    };
  }, [statusFilter, overdueOnly, page, fetchBorrowings]);

  async function runTransition(
    requestId: string,
    action: "cancel" | "approve" | "reject" | "issue" | "return",
    payload?: Record<string, unknown>,
    successText?: string
  ): Promise<boolean> {
    setErrorMessage(null);
    setStatusMessage(null);
    setBusyId(requestId);

    try {
      const response = await fetch(`/api/borrowings/${requestId}/${action}`, {
        method: "PATCH",
        ...(payload
          ? {
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify(payload),
            }
          : {}),
      });
      const body = (await response.json()) as ActionApiResponse;

      if (!response.ok || !body.data) {
        setErrorMessage(
          body.error?.message ?? `Could not ${action} borrow request.`
        );
        return false;
      }

      setStatusMessage(successText ?? "Borrow request updated.");
      await fetchBorrowings({ status: statusFilter, overdueOnly, page });
      router.refresh();
      return true;
    } catch {
      setErrorMessage("Network error while updating borrow request.");
      return false;
    } finally {
      setBusyId(null);
    }
  }

  const totalPages = Math.max(1, Math.ceil(data.total / data.pageSize));
  const hasFilters = statusFilter !== "ALL" || overdueOnly;

  const exportQuery = new URLSearchParams();
  if (overdueOnly) {
    exportQuery.set("overdueOnly", "true");
  } else if (statusFilter !== "ALL") {
    exportQuery.set("status", statusFilter);
  }
  const borrowingsExportHref = exportQuery.toString()
    ? `/api/reports/borrowings?${exportQuery.toString()}`
    : "/api/reports/borrowings";

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 border-b border-[#E1E6ED] pb-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-xl font-semibold tracking-tight text-[#172335]">
            {isStaff ? "Borrowing & Loans" : "My Borrowing & Loans"}
          </h1>
          <p className="mt-0.5 text-xs text-[#64748B]">
            {isStaff
              ? "Review pending loan requests, issue approved equipment to custodians, and record returned condition."
              : "Request available laboratory equipment (up to 7 days) and monitor your Expected Return Dates."}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {isStaff ? (
            <Button variant="outline" size="sm" asChild>
              <a
                href={borrowingsExportHref}
                download="labledger-borrowings.csv"
              >
                <Download className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Export CSV</span>
              </a>
            </Button>
          ) : null}
          <Button
            type="button"
            size="sm"
            onClick={() => {
              startTransition(() => {
                setShowRequestForm((prev) => !prev);
                setErrorMessage(null);
                setStatusMessage(null);
              });
            }}
          >
            {showRequestForm ? (
              <>
                <X className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Close Request Form</span>
              </>
            ) : (
              <>
                <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Request Equipment</span>
              </>
            )}
          </Button>
        </div>
      </div>

      {statusMessage ? (
        <div
          role="status"
          className="flex items-start gap-2 rounded-[6px] border border-[#16835D]/30 bg-[#16835D]/10 px-4 py-3 text-sm text-[#16835D]"
        >
          <CheckCircle2
            className="mt-0.5 h-4 w-4 shrink-0"
            aria-hidden="true"
          />
          <span>{statusMessage}</span>
        </div>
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

      {showRequestForm ? (
        <Card className="bg-white">
          <CardHeader>
            <CardTitle className="text-lg">New Borrow Request</CardTitle>
            <CardDescription>
              Submit a single-item borrow request for approval by a Lab
              Assistant.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <BorrowRequestForm
              availableEquipment={availableEquipment}
              defaultEquipmentId={defaultEquipmentId}
              onCancel={() => setShowRequestForm(false)}
              onSuccess={() => {
                setShowRequestForm(false);
                setStatusMessage(
                  "Borrow request submitted and awaiting staff approval."
                );
                setPage(1);
                void fetchBorrowings({
                  status: statusFilter,
                  overdueOnly,
                  page: 1,
                });
                router.refresh();
              }}
            />
          </CardContent>
        </Card>
      ) : null}

      <Card className="bg-white">
        <CardHeader className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-3">
              <div>
                <label htmlFor="borrow-status-filter" className="sr-only">
                  Filter by borrow status
                </label>
                <select
                  id="borrow-status-filter"
                  value={statusFilter}
                  disabled={overdueOnly}
                  onChange={(event) => {
                    const next = event.target.value as StatusFilter;
                    startTransition(() => {
                      setStatusFilter(next);
                      setPage(1);
                    });
                  }}
                  className={SELECT_CLASS_NAME}
                >
                  <option value="ALL">All Statuses</option>
                  <option value="PENDING">Pending</option>
                  <option value="APPROVED">Approved</option>
                  <option value="ISSUED">Issued</option>
                  <option value="RETURNED">Returned</option>
                  <option value="REJECTED">Rejected</option>
                  <option value="CANCELLED">Cancelled</option>
                </select>
              </div>

              <label className="inline-flex cursor-pointer items-center gap-2 text-sm text-slate-700">
                <input
                  type="checkbox"
                  checked={overdueOnly}
                  onChange={(event) => {
                    const next = event.target.checked;
                    startTransition(() => {
                      setOverdueOnly(next);
                      setPage(1);
                    });
                  }}
                  className="h-4 w-4 rounded border-slate-300 text-primary focus:ring-primary"
                />
                <span>Overdue Only</span>
              </label>

              {hasFilters ? (
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  onClick={() => {
                    startTransition(() => {
                      setStatusFilter("ALL");
                      setOverdueOnly(false);
                      setPage(1);
                    });
                  }}
                >
                  Clear Filters
                </Button>
              ) : null}
            </div>

            <p className="inline-flex items-center gap-2 text-xs tabular-nums text-[#64748B]">
              {isLoading ? (
                <Loader2
                  className="h-3.5 w-3.5 animate-spin text-[#356AE6]"
                  aria-hidden="true"
                />
              ) : null}
              <span>
                {data.total} {data.total === 1 ? "request" : "requests"}
              </span>
            </p>
          </div>
        </CardHeader>

        <CardContent>
          {isLoading && data.items.length === 0 ? (
            <div
              role="status"
              aria-label="Loading borrow requests"
              className="flex items-center justify-center gap-2 py-12 text-sm text-[#64748B]"
            >
              <Loader2 className="h-5 w-5 animate-spin" aria-hidden="true" />
              <span>Loading borrow requests...</span>
            </div>
          ) : data.items.length === 0 ? (
            <EmptyState
              icon={<ArrowLeftRight className="h-6 w-6" aria-hidden="true" />}
              title={
                hasFilters
                  ? "No borrow requests match your filters"
                  : "No borrow requests yet"
              }
              description={
                hasFilters
                  ? "Try clearing your status or overdue filters."
                  : "Submit a request using the Request Equipment button above or by scanning an equipment QR code."
              }
            />
          ) : (
            <div
              aria-busy={isLoading}
              className={`space-y-4 transition-opacity duration-150 ${isLoading ? "pointer-events-none opacity-60" : "opacity-100"}`}
            >
              {data.items.map((item) => {
                const isOwner = item.studentId === currentUserId;
                const isBusy = busyId === item.id;
                const isRejecting = rejectingId === item.id;
                const isReturning = returningId === item.id;

                return (
                  <div
                    key={item.id}
                    className="rounded-[8px] border border-[#E1E6ED] bg-white p-4 shadow-[0_1px_2px_rgba(22,38,59,0.03)]"
                  >
                    <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                      <div className="space-y-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <Link
                            href={`/equipment/${item.equipment.id}`}
                            prefetch={false}
                            className="font-mono text-xs font-medium text-[#356AE6] hover:underline"
                          >
                            {item.equipment.assetCode}
                          </Link>
                          <Link
                            href={`/equipment/${item.equipment.id}`}
                            prefetch={false}
                            className="font-medium text-[#172335] hover:text-[#356AE6] hover:underline"
                          >
                            {item.equipment.name}
                          </Link>
                          <BorrowStatusBadge
                            status={item.status}
                            dueDate={item.dueDate}
                          />
                        </div>

                        <p className="text-xs text-[#64748B]">
                          {item.equipment.categoryName} · Laboratory Location:{" "}
                          {item.equipment.locationName}
                          {isStaff
                            ? ` · Equipment Custodian: ${item.student.name} (${item.student.email})`
                            : ""}
                        </p>

                        <p className="text-xs text-[#64748B]">
                          Expected Return Date:{" "}
                          <span className="font-mono font-medium text-[#172335]">
                            {formatDateTime(item.dueDate)}
                          </span>
                          {item.issuedAt ? (
                            <>
                              {" · "}Issued Date:{" "}
                              <span className="font-mono">
                                {formatDateTime(item.issuedAt)}
                              </span>
                            </>
                          ) : null}
                          {item.returnedAt ? (
                            <>
                              {" · "}Returned:{" "}
                              <span className="font-mono">
                                {formatDateTime(item.returnedAt)}
                              </span>{" "}
                              (Equipment Condition:{" "}
                              {item.returnCondition ?? "GOOD"})
                            </>
                          ) : null}
                        </p>

                        {item.purpose ? (
                          <p className="text-xs text-slate-700">
                            Purpose: {item.purpose}
                          </p>
                        ) : null}

                        {item.rejectionReason ? (
                          <p className="text-xs text-destructive">
                            Rejection reason: {item.rejectionReason}
                          </p>
                        ) : null}

                        {item.returnNotes ? (
                          <p className="text-xs text-slate-700">
                            Return notes: {item.returnNotes}
                          </p>
                        ) : null}
                      </div>

                      <div className="flex flex-wrap items-center gap-2">
                        {isOwner && item.status === "PENDING" ? (
                          <Button
                            type="button"
                            size="sm"
                            variant="outline"
                            disabled={isBusy}
                            onClick={() =>
                              void runTransition(
                                item.id,
                                "cancel",
                                undefined,
                                "Borrow request cancelled."
                              )
                            }
                          >
                            {isBusy ? (
                              <Loader2
                                className="h-3.5 w-3.5 animate-spin"
                                aria-hidden="true"
                              />
                            ) : (
                              <Ban className="h-3.5 w-3.5" aria-hidden="true" />
                            )}
                            <span>Cancel</span>
                          </Button>
                        ) : null}

                        {isStaff && item.status === "PENDING" ? (
                          <>
                            <Button
                              type="button"
                              size="sm"
                              disabled={isBusy}
                              onClick={() =>
                                void runTransition(
                                  item.id,
                                  "approve",
                                  undefined,
                                  `Approved request for ${item.equipment.assetCode}.`
                                )
                              }
                            >
                              <Check className="h-3.5 w-3.5" aria-hidden="true" />
                              <span>Approve</span>
                            </Button>
                            <Button
                              type="button"
                              size="sm"
                              variant="destructive"
                              disabled={isBusy}
                              onClick={() => {
                                setRejectingId(isRejecting ? null : item.id);
                                setRejectionReason("");
                                setReturningId(null);
                              }}
                            >
                              <X className="h-3.5 w-3.5" aria-hidden="true" />
                              <span>Reject</span>
                            </Button>
                          </>
                        ) : null}

                        {isStaff && item.status === "APPROVED" ? (
                          <Button
                            type="button"
                            size="sm"
                            disabled={isBusy}
                            onClick={() =>
                              void runTransition(
                                item.id,
                                "issue",
                                undefined,
                                `Issued ${item.equipment.assetCode} to ${item.student.name}.`
                              )
                            }
                          >
                            <Send className="h-3.5 w-3.5" aria-hidden="true" />
                            <span>Issue Item</span>
                          </Button>
                        ) : null}

                        {isStaff && item.status === "ISSUED" ? (
                          <Button
                            type="button"
                            size="sm"
                            variant="outline"
                            disabled={isBusy}
                            onClick={() => {
                              setReturningId(isReturning ? null : item.id);
                              setReturnCondition("GOOD");
                              setReturnNotes("");
                              setRejectingId(null);
                            }}
                          >
                            <PackageCheck
                              className="h-3.5 w-3.5"
                              aria-hidden="true"
                            />
                            <span>Record Return</span>
                          </Button>
                        ) : null}
                      </div>
                    </div>

                    {isStaff && isRejecting ? (
                      <form
                        className="mt-4 flex flex-col gap-2 rounded-[6px] border border-[#E1E6ED] bg-[#F8FAFC] p-3 sm:flex-row sm:items-end"
                        onSubmit={(event) => {
                          event.preventDefault();
                          void runTransition(
                            item.id,
                            "reject",
                            { rejectionReason },
                            "Borrow request rejected."
                          ).then((ok) => {
                            if (ok) {
                              setRejectingId(null);
                              setRejectionReason("");
                            }
                          });
                        }}
                      >
                        <div className="flex-1 space-y-1">
                          <label
                            htmlFor={`reject-reason-${item.id}`}
                            className="text-xs font-medium text-slate-900"
                          >
                            Rejection Reason
                          </label>
                          <Input
                            id={`reject-reason-${item.id}`}
                            placeholder="Explain why this request cannot be approved"
                            value={rejectionReason}
                            onChange={(event) =>
                              setRejectionReason(event.target.value)
                            }
                            disabled={isBusy}
                          />
                        </div>
                        <div className="flex items-center gap-2">
                          <Button
                            type="submit"
                            size="sm"
                            variant="destructive"
                            disabled={isBusy || rejectionReason.trim().length < 2}
                          >
                            Confirm Reject
                          </Button>
                          <Button
                            type="button"
                            size="sm"
                            variant="outline"
                            disabled={isBusy}
                            onClick={() => setRejectingId(null)}
                          >
                            Cancel
                          </Button>
                        </div>
                      </form>
                    ) : null}

                    {isStaff && isReturning ? (
                      <form
                        className="mt-4 grid gap-3 rounded-[6px] border border-[#E1E6ED] bg-[#F8FAFC] p-3 sm:grid-cols-12"
                        onSubmit={(event) => {
                          event.preventDefault();
                          void runTransition(
                            item.id,
                            "return",
                            {
                              returnCondition,
                              returnNotes: returnNotes.trim() || undefined,
                            },
                            `Recorded return for ${item.equipment.assetCode} (${returnCondition}).`
                          ).then((ok) => {
                            if (ok) {
                              setReturningId(null);
                              setReturnNotes("");
                            }
                          });
                        }}
                      >
                        <div className="space-y-1 sm:col-span-3">
                          <label
                            htmlFor={`return-condition-${item.id}`}
                            className="text-xs font-medium text-slate-900"
                          >
                            Return Condition
                          </label>
                          <select
                            id={`return-condition-${item.id}`}
                            value={returnCondition}
                            onChange={(event) =>
                              setReturnCondition(
                                event.target.value as ReturnCondition
                              )
                            }
                            disabled={isBusy}
                            className={`${SELECT_CLASS_NAME} w-full`}
                          >
                            <option value="GOOD">Good (Available)</option>
                            <option value="DAMAGED">Damaged</option>
                          </select>
                        </div>

                        <div className="space-y-1 sm:col-span-6">
                          <label
                            htmlFor={`return-notes-${item.id}`}
                            className="text-xs font-medium text-slate-900"
                          >
                            Inspection Notes{" "}
                            {returnCondition === "DAMAGED"
                              ? "(required)"
                              : "(optional)"}
                          </label>
                          <Input
                            id={`return-notes-${item.id}`}
                            placeholder={
                              returnCondition === "DAMAGED"
                                ? "Describe the damage observed on return"
                                : "Optional condition notes"
                            }
                            value={returnNotes}
                            onChange={(event) =>
                              setReturnNotes(event.target.value)
                            }
                            disabled={isBusy}
                          />
                        </div>

                        <div className="flex items-end gap-2 sm:col-span-3">
                          <Button
                            type="submit"
                            size="sm"
                            disabled={
                              isBusy ||
                              (returnCondition === "DAMAGED" &&
                                returnNotes.trim().length < 2)
                            }
                          >
                            Complete Return
                          </Button>
                          <Button
                            type="button"
                            size="sm"
                            variant="outline"
                            disabled={isBusy}
                            onClick={() => setReturningId(null)}
                          >
                            Cancel
                          </Button>
                        </div>
                      </form>
                    ) : null}
                  </div>
                );
              })}

              {totalPages > 1 ? (
                <div className="flex items-center justify-between border-t pt-4">
                  <p className="text-xs text-slate-600">
                    Page {data.page} of {totalPages}
                  </p>
                  <div className="flex items-center gap-2">
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      disabled={data.page <= 1 || isLoading}
                      onClick={() => setPage((prev) => Math.max(1, prev - 1))}
                    >
                      <ChevronLeft className="h-4 w-4" aria-hidden="true" />
                      <span>Previous</span>
                    </Button>
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      disabled={data.page >= totalPages || isLoading}
                      onClick={() =>
                        setPage((prev) => Math.min(totalPages, prev + 1))
                      }
                    >
                      <span>Next</span>
                      <ChevronRight className="h-4 w-4" aria-hidden="true" />
                    </Button>
                  </div>
                </div>
              ) : null}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
