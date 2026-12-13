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
import type { EquipmentStatus, Role } from "@prisma/client";
import {
  AlertCircle,
  Archive,
  ArrowLeftRight,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Download,
  ExternalLink,
  LayoutGrid,
  List,
  Loader2,
  Package,
  Plus,
  QrCode,
  Search,
  X,
} from "lucide-react";
import type {
  EquipmentItemDto,
  TaxonomySelectOption,
} from "@/components/features/equipment/EquipmentForm";

const EquipmentForm = dynamic(
  () =>
    import("@/components/features/equipment/EquipmentForm").then(
      (mod) => mod.EquipmentForm
    ),
  {
    loading: () => (
      <div
        role="status"
        aria-label="Loading equipment form"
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
import { EquipmentStatusBadge } from "@/components/features/equipment/EquipmentStatusBadge";
import { EmptyState } from "@/components/features/layout/EmptyState";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";

export interface SerializedEquipmentList {
  items: EquipmentItemDto[];
  total: number;
  page: number;
  pageSize: number;
}

export interface EquipmentCatalogProps {
  initialData: SerializedEquipmentList;
  categories: ReadonlyArray<TaxonomySelectOption>;
  locations: ReadonlyArray<TaxonomySelectOption>;
  userRole: Role;
  initialSearch?: string;
  initialOpenCreate?: boolean;
}

type StatusFilter = "ALL" | EquipmentStatus;

interface EquipmentListApiResponse {
  data?: SerializedEquipmentList;
  error?: { message?: string };
}

const SELECT_CLASS_NAME =
  "flex h-9 w-full rounded-[6px] border border-[#E1E6ED] bg-white px-3 py-1 text-sm text-[#172335] transition-colors focus-visible:border-[#356AE6] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#356AE6]/25";

export function EquipmentCatalog({
  initialData,
  categories,
  locations,
  userRole,
  initialSearch = "",
  initialOpenCreate = false,
}: EquipmentCatalogProps) {
  const router = useRouter();
  const canManageEquipment =
    userRole === "LAB_ASSISTANT" || userRole === "ADMIN";

  const [data, setData] = useState<SerializedEquipmentList>(initialData);
  const [search, setSearch] = useState(initialSearch);
  const [statusFilter, setStatusFilter] = useState<StatusFilter>("ALL");
  const [categoryFilter, setCategoryFilter] = useState("ALL");
  const [locationFilter, setLocationFilter] = useState("ALL");
  const [includeArchived, setIncludeArchived] = useState(false);
  const [page, setPage] = useState(initialData.page);
  const [viewMode, setViewMode] = useState<"table" | "grid">("table");
  const [isLoading, setIsLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [showCreateForm, setShowCreateForm] = useState(
    canManageEquipment && initialOpenCreate
  );
  const [, startTransition] = useTransition();
  const lastFetchedKeyRef = useRef(
    JSON.stringify({
      search: initialSearch,
      status: "ALL",
      categoryId: "ALL",
      locationId: "ALL",
      includeArchived: false,
      page: initialData.page,
    })
  );

  const fetchEquipment = useCallback(
    async (
      params: {
        search: string;
        status: StatusFilter;
        categoryId: string;
        locationId: string;
        includeArchived: boolean;
        page: number;
      },
      signal?: AbortSignal
    ): Promise<void> => {
      setIsLoading(true);
      setErrorMessage(null);

      try {
        const query = new URLSearchParams();
        if (params.search.trim()) {
          query.set("search", params.search.trim());
        }
        if (params.status !== "ALL") {
          query.set("status", params.status);
        }
        if (params.categoryId !== "ALL") {
          query.set("categoryId", params.categoryId);
        }
        if (params.locationId !== "ALL") {
          query.set("locationId", params.locationId);
        }
        if (canManageEquipment && params.includeArchived) {
          query.set("includeArchived", "true");
        }
        query.set("page", String(params.page));
        query.set("pageSize", String(initialData.pageSize));

        const response = await fetch(`/api/equipment?${query.toString()}`, {
          cache: "no-store",
          signal,
        });
        const body = (await response.json()) as EquipmentListApiResponse;

        if (!response.ok || !body.data) {
          setErrorMessage(
            body.error?.message ?? "Failed to load equipment inventory."
          );
          return;
        }

        setData(body.data);
      } catch (error: unknown) {
        if (error instanceof DOMException && error.name === "AbortError") {
          return;
        }
        setErrorMessage("Network error while loading equipment inventory.");
      } finally {
        setIsLoading(false);
      }
    },
    [canManageEquipment, initialData.pageSize]
  );

  useEffect(() => {
    const queryKey = JSON.stringify({
      search,
      status: statusFilter,
      categoryId: categoryFilter,
      locationId: locationFilter,
      includeArchived,
      page,
    });
    if (queryKey === lastFetchedKeyRef.current) {
      return;
    }

    const controller = new AbortController();
    const timer = setTimeout(() => {
      lastFetchedKeyRef.current = queryKey;
      void fetchEquipment(
        {
          search,
          status: statusFilter,
          categoryId: categoryFilter,
          locationId: locationFilter,
          includeArchived,
          page,
        },
        controller.signal
      );
    }, 250);

    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [
    search,
    statusFilter,
    categoryFilter,
    locationFilter,
    includeArchived,
    page,
    fetchEquipment,
  ]);

  const hasActiveFilters =
    search.trim().length > 0 ||
    statusFilter !== "ALL" ||
    categoryFilter !== "ALL" ||
    locationFilter !== "ALL" ||
    includeArchived;

  function clearFilters(): void {
    startTransition(() => {
      setSearch("");
      setStatusFilter("ALL");
      setCategoryFilter("ALL");
      setLocationFilter("ALL");
      setIncludeArchived(false);
      setPage(1);
    });
  }

  const totalPages = Math.max(1, Math.ceil(data.total / data.pageSize));
  const startIndex =
    data.total === 0 ? 0 : (data.page - 1) * data.pageSize + 1;
  const endIndex = Math.min(data.total, data.page * data.pageSize);

  const exportQuery = new URLSearchParams();
  if (statusFilter !== "ALL") {
    exportQuery.set("status", statusFilter);
  }
  if (categoryFilter !== "ALL") {
    exportQuery.set("categoryId", categoryFilter);
  }
  if (locationFilter !== "ALL") {
    exportQuery.set("locationId", locationFilter);
  }
  if (includeArchived) {
    exportQuery.set("includeArchived", "true");
  }
  const inventoryExportHref = exportQuery.toString()
    ? `/api/reports/inventory?${exportQuery.toString()}`
    : "/api/reports/inventory";

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 border-b border-[#E1E6ED] pb-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-xl font-semibold tracking-tight text-[#172335]">
            Equipment Inventory
          </h1>
          <p className="mt-0.5 text-xs text-[#64748B]">
            Track individual laboratory assets by Asset ID, Serial Number,
            Equipment Condition, and Laboratory Location.
          </p>
        </div>

        {canManageEquipment ? (
          <div className="flex flex-wrap items-center gap-2">
            <Button variant="outline" size="sm" asChild>
              <a href={inventoryExportHref} download="labledger-inventory.csv">
                <Download className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Export CSV</span>
              </a>
            </Button>
            <Button
              type="button"
              size="sm"
              onClick={() => {
                startTransition(() => {
                  setShowCreateForm((prev) => !prev);
                  setStatusMessage(null);
                });
              }}
            >
              {showCreateForm ? (
                <>
                  <X className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Close Form</span>
                </>
              ) : (
                <>
                  <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Add Equipment</span>
                </>
              )}
            </Button>
          </div>
        ) : null}
      </div>

      {statusMessage ? (
        <div
          role="status"
          className="flex items-start gap-2 rounded-md border border-emerald-300 bg-emerald-50 px-4 py-3 text-sm text-emerald-900"
        >
          <CheckCircle2
            className="mt-0.5 h-4 w-4 shrink-0"
            aria-hidden="true"
          />
          <span>{statusMessage}</span>
        </div>
      ) : null}

      {canManageEquipment && showCreateForm ? (
        <Card className="bg-white">
          <CardHeader>
            <CardTitle className="text-lg">Add Individual Equipment</CardTitle>
            <CardDescription>
              Register a new trackable laboratory asset. A unique QR code is
              generated automatically for its detail page.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <EquipmentForm
              mode="create"
              categories={categories}
              locations={locations}
              onCancel={() => setShowCreateForm(false)}
              onSuccess={(created) => {
                setShowCreateForm(false);
                setStatusMessage(
                  `Added ${created.assetCode} — ${created.name}.`
                );
                setPage(1);
                void fetchEquipment({
                  search,
                  status: statusFilter,
                  categoryId: categoryFilter,
                  locationId: locationFilter,
                  includeArchived,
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
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <div className="relative">
              <label htmlFor="equipment-search" className="sr-only">
                Search by asset code, name, or serial number
              </label>
              <Search
                className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400"
                aria-hidden="true"
              />
              <Input
                id="equipment-search"
                type="search"
                placeholder="Search code, name, or serial..."
                value={search}
                onChange={(event) => {
                  setSearch(event.target.value);
                  setPage(1);
                }}
                className="pl-9"
              />
            </div>

            <div>
              <label htmlFor="equipment-status-filter" className="sr-only">
                Filter by status
              </label>
              <select
                id="equipment-status-filter"
                value={statusFilter}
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
                <option value="AVAILABLE">Available</option>
                <option value="BORROWED">Borrowed</option>
                <option value="DAMAGED">Damaged</option>
                <option value="IN_MAINTENANCE">In Maintenance</option>
              </select>
            </div>

            <div>
              <label htmlFor="equipment-category-filter" className="sr-only">
                Filter by category
              </label>
              <select
                id="equipment-category-filter"
                value={categoryFilter}
                onChange={(event) => {
                  const next = event.target.value;
                  startTransition(() => {
                    setCategoryFilter(next);
                    setPage(1);
                  });
                }}
                className={SELECT_CLASS_NAME}
              >
                <option value="ALL">All Categories</option>
                {categories.map((category) => (
                  <option key={category.id} value={category.id}>
                    {category.name}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label htmlFor="equipment-location-filter" className="sr-only">
                Filter by location
              </label>
              <select
                id="equipment-location-filter"
                value={locationFilter}
                onChange={(event) => {
                  const next = event.target.value;
                  startTransition(() => {
                    setLocationFilter(next);
                    setPage(1);
                  });
                }}
                className={SELECT_CLASS_NAME}
              >
                <option value="ALL">All Locations</option>
                {locations.map((location) => (
                  <option key={location.id} value={location.id}>
                    {location.name}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-4">
              {canManageEquipment ? (
                <label className="inline-flex cursor-pointer items-center gap-2 text-sm text-slate-700">
                  <input
                    type="checkbox"
                    checked={includeArchived}
                    onChange={(event) => {
                      const next = event.target.checked;
                      startTransition(() => {
                        setIncludeArchived(next);
                        setPage(1);
                      });
                    }}
                    className="h-4 w-4 rounded border-slate-300 text-primary focus:ring-primary"
                  />
                  <span>Include Archived</span>
                </label>
              ) : null}

              {hasActiveFilters ? (
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  onClick={clearFilters}
                >
                  Clear Filters
                </Button>
              ) : null}
            </div>

            <div className="flex items-center gap-3">
              <p className="inline-flex items-center gap-2 text-xs tabular-nums text-[#64748B]">
                {isLoading ? (
                  <Loader2
                    className="h-3.5 w-3.5 animate-spin text-[#356AE6]"
                    aria-hidden="true"
                  />
                ) : null}
                <span>
                  {data.total === 0
                    ? "0 items"
                    : `Showing ${startIndex}–${endIndex} of ${data.total} items`}
                </span>
              </p>

              <div
                role="group"
                aria-label="Equipment view mode"
                className="inline-flex rounded-[6px] border border-[#E1E6ED] bg-[#F3F5F8] p-0.5"
              >
                <button
                  type="button"
                  onClick={() => startTransition(() => setViewMode("table"))}
                  aria-pressed={viewMode === "table"}
                  className={`inline-flex items-center gap-1.5 rounded-[4px] px-2.5 py-1 text-xs font-medium transition-colors ${
                    viewMode === "table"
                      ? "bg-white text-[#172335] shadow-[0_1px_2px_rgba(22,38,59,0.06)]"
                      : "text-[#64748B] hover:text-[#172335]"
                  }`}
                >
                  <List className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Table</span>
                </button>
                <button
                  type="button"
                  onClick={() => startTransition(() => setViewMode("grid"))}
                  aria-pressed={viewMode === "grid"}
                  className={`inline-flex items-center gap-1.5 rounded-[4px] px-2.5 py-1 text-xs font-medium transition-colors ${
                    viewMode === "grid"
                      ? "bg-white text-[#172335] shadow-[0_1px_2px_rgba(22,38,59,0.06)]"
                      : "text-[#64748B] hover:text-[#172335]"
                  }`}
                >
                  <LayoutGrid className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Grid</span>
                </button>
              </div>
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
        </CardHeader>

        <CardContent>
          {isLoading && data.items.length === 0 ? (
            <div
              role="status"
              aria-label="Loading equipment inventory"
              className="flex items-center justify-center gap-2 py-12 text-sm text-[#64748B]"
            >
              <Loader2 className="h-5 w-5 animate-spin" aria-hidden="true" />
              <span>Loading equipment...</span>
            </div>
          ) : data.items.length === 0 ? (
            <EmptyState
              icon={<Package className="h-6 w-6" aria-hidden="true" />}
              title={
                hasActiveFilters
                  ? "No equipment matches your filters"
                  : "No equipment registered yet"
              }
              description={
                hasActiveFilters
                  ? "Try clearing or adjusting your search query, status, category, or location filters."
                  : canManageEquipment
                    ? "Add your first laboratory instrument using the Add Equipment button above."
                    : "Laboratory equipment will appear here once staff add items to the inventory."
              }
              action={
                hasActiveFilters ? (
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
              className={`transition-opacity duration-150 ${isLoading ? "pointer-events-none opacity-60" : "opacity-100"}`}
            >
              {viewMode === "table" ? (
                <div className="overflow-x-auto rounded-[8px] border border-[#E1E6ED]">
                  <table className="w-full min-w-[820px] border-collapse text-left text-sm">
                    <thead>
                      <tr className="border-b border-[#E1E6ED] bg-[#F8FAFC] text-[11px] font-semibold uppercase tracking-wider text-[#64748B]">
                        <th scope="col" className="min-w-[115px] px-3 py-2.5">
                          Asset ID
                        </th>
                        <th scope="col" className="min-w-[220px] px-3 py-2.5">
                          Equipment Name
                        </th>
                        <th scope="col" className="min-w-[150px] px-3 py-2.5">
                          Category
                        </th>
                        <th scope="col" className="min-w-[150px] px-3 py-2.5">
                          Laboratory Location
                        </th>
                        <th scope="col" className="min-w-[130px] px-3 py-2.5">
                          Equipment Condition
                        </th>
                        <th
                          scope="col"
                          className="min-w-[165px] px-3 py-2.5 text-right"
                        >
                          Actions
                        </th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#E1E6ED]/80 bg-white">
                      {data.items.map((item) => (
                        <tr
                          key={item.id}
                          className="transition-colors duration-150 hover:bg-[#F8FAFC]"
                        >
                          <td className="whitespace-nowrap px-3 py-2.5">
                            <Link
                              href={`/equipment/${item.id}`}
                              prefetch={false}
                              className="font-mono text-xs font-medium tabular-nums text-[#356AE6] hover:underline"
                            >
                              {item.assetCode}
                            </Link>
                          </td>

                          <td className="px-3 py-2.5">
                            <div className="flex flex-wrap items-center gap-2">
                              <Link
                                href={`/equipment/${item.id}`}
                                prefetch={false}
                                className="font-medium text-[#172335] hover:text-[#356AE6] hover:underline"
                              >
                                {item.name}
                              </Link>
                              {item.isArchived ? (
                                <Badge
                                  variant="secondary"
                                  className="inline-flex items-center gap-1 rounded-[4px] text-[11px]"
                                >
                                  <Archive
                                    className="h-3 w-3"
                                    aria-hidden="true"
                                  />
                                  <span>Archived</span>
                                </Badge>
                              ) : null}
                            </div>
                            {item.serialNumber || item.description ? (
                              <p className="mt-0.5 line-clamp-1 text-xs text-[#64748B]">
                                {item.serialNumber ? (
                                  <span className="font-mono">
                                    S/N: {item.serialNumber}
                                  </span>
                                ) : (
                                  item.description
                                )}
                              </p>
                            ) : null}
                          </td>

                          <td className="whitespace-nowrap px-3 py-2.5 text-xs text-[#64748B]">
                            {item.category.name}
                          </td>

                          <td className="whitespace-nowrap px-3 py-2.5 text-xs text-[#64748B]">
                            {item.location.name}
                          </td>

                          <td className="whitespace-nowrap px-3 py-2.5">
                            <EquipmentStatusBadge status={item.status} />
                          </td>

                          <td className="whitespace-nowrap px-3 py-2.5 text-right">
                            <div className="inline-flex items-center justify-end gap-1.5">
                              <Button
                                variant="outline"
                                size="sm"
                                className="h-7 rounded-[6px] px-2.5 text-xs"
                                asChild
                              >
                                <Link
                                  href={`/equipment/${item.id}`}
                                  prefetch={false}
                                >
                                  <QrCode
                                    className="h-3.5 w-3.5"
                                    aria-hidden="true"
                                  />
                                  <span>View QR</span>
                                </Link>
                              </Button>
                              {item.status === "AVAILABLE" &&
                              !item.isArchived ? (
                                <Button
                                  variant="outline"
                                  size="sm"
                                  className="h-7 rounded-[6px] border-[#356AE6]/25 bg-[#356AE6]/10 px-2.5 text-xs text-[#356AE6] hover:bg-[#356AE6]/15"
                                  asChild
                                >
                                  <Link
                                    href={`/borrowings?equipmentId=${item.id}`}
                                    prefetch={false}
                                  >
                                    <ArrowLeftRight
                                      className="h-3.5 w-3.5"
                                      aria-hidden="true"
                                    />
                                    <span>Borrow</span>
                                  </Link>
                                </Button>
                              ) : null}
                            </div>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              ) : (
                <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                  {data.items.map((item) => (
                    <article
                      key={item.id}
                      className="flex flex-col justify-between rounded-[8px] border border-[#E1E6ED] bg-white p-4 shadow-[0_1px_2px_rgba(22,38,59,0.03)] transition-colors hover:border-[#356AE6]/40"
                    >
                      <div className="space-y-3">
                        <div className="flex items-start justify-between gap-2">
                          <Link
                            href={`/equipment/${item.id}`}
                            prefetch={false}
                            className="font-mono text-xs font-semibold text-[#356AE6] hover:underline"
                          >
                            {item.assetCode}
                          </Link>
                          <div className="flex flex-wrap items-center justify-end gap-1.5">
                            <EquipmentStatusBadge status={item.status} />
                            {item.isArchived ? (
                              <Badge
                                variant="secondary"
                                className="inline-flex items-center gap-1 rounded-[4px] text-[11px]"
                              >
                                <Archive
                                  className="h-3 w-3"
                                  aria-hidden="true"
                                />
                                <span>Archived</span>
                              </Badge>
                            ) : null}
                          </div>
                        </div>

                        <div>
                          <Link
                            href={`/equipment/${item.id}`}
                            prefetch={false}
                            className="block text-sm font-semibold text-[#172335] hover:text-[#356AE6] hover:underline"
                          >
                            {item.name}
                          </Link>
                          <p className="mt-0.5 font-mono text-[11px] text-[#64748B]">
                            S/N: {item.serialNumber ?? "Not recorded"}
                          </p>
                        </div>

                        <dl className="grid grid-cols-2 gap-2 border-t border-[#E1E6ED]/70 pt-2.5 text-xs">
                          <div>
                            <dt className="font-mono text-[10px] uppercase tracking-wider text-[#64748B]">
                              Category
                            </dt>
                            <dd className="mt-0.5 truncate font-medium text-[#172335]">
                              {item.category.name}
                            </dd>
                          </div>
                          <div>
                            <dt className="font-mono text-[10px] uppercase tracking-wider text-[#64748B]">
                              Location
                            </dt>
                            <dd className="mt-0.5 truncate font-medium text-[#172335]">
                              {item.location.name}
                            </dd>
                          </div>
                        </dl>
                      </div>

                      <div className="mt-4 flex items-center justify-between gap-2 border-t border-[#E1E6ED]/70 pt-3">
                        <div className="flex items-center gap-1.5">
                          <Button
                            variant="outline"
                            size="sm"
                            className="h-7 rounded-[6px] px-2.5 text-xs"
                            asChild
                          >
                            <Link
                              href={`/equipment/${item.id}`}
                              prefetch={false}
                            >
                              <ExternalLink
                                className="h-3 w-3"
                                aria-hidden="true"
                              />
                              <span>Details</span>
                            </Link>
                          </Button>
                          <Button
                            variant="outline"
                            size="sm"
                            className="h-7 rounded-[6px] px-2.5 text-xs"
                            asChild
                          >
                            <Link
                              href={`/equipment/${item.id}`}
                              prefetch={false}
                            >
                              <QrCode
                                className="h-3 w-3"
                                aria-hidden="true"
                              />
                              <span>QR</span>
                            </Link>
                          </Button>
                        </div>

                        {item.status === "AVAILABLE" && !item.isArchived ? (
                          <Button
                            variant="outline"
                            size="sm"
                            className="h-7 rounded-[6px] border-[#356AE6]/25 bg-[#356AE6]/10 px-2.5 text-xs text-[#356AE6] hover:bg-[#356AE6]/15"
                            asChild
                          >
                            <Link
                              href={`/borrowings?equipmentId=${item.id}`}
                              prefetch={false}
                            >
                              <ArrowLeftRight
                                className="h-3 w-3"
                                aria-hidden="true"
                              />
                              <span>Borrow</span>
                            </Link>
                          </Button>
                        ) : null}
                      </div>
                    </article>
                  ))}
                </div>
              )}

              {totalPages > 1 ? (
                <div className="mt-4 flex items-center justify-between border-t border-[#E1E6ED] pt-4">
                  <p className="text-xs tabular-nums text-[#64748B]">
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
