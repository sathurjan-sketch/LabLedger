"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import type { EquipmentStatus, Role } from "@prisma/client";
import {
  AlertCircle,
  Archive,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Download,
  Loader2,
  Package,
  Plus,
  Search,
  X,
} from "lucide-react";
import {
  EquipmentForm,
  type EquipmentItemDto,
  type TaxonomySelectOption,
} from "@/components/features/equipment/EquipmentForm";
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
}

type StatusFilter = "ALL" | EquipmentStatus;

interface EquipmentListApiResponse {
  data?: SerializedEquipmentList;
  error?: { message?: string };
}

const SELECT_CLASS_NAME =
  "flex h-9 w-full rounded-md border border-input bg-background px-3 py-1 text-sm shadow-sm focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring";

export function EquipmentCatalog({
  initialData,
  categories,
  locations,
  userRole,
}: EquipmentCatalogProps) {
  const router = useRouter();
  const canManageEquipment =
    userRole === "LAB_ASSISTANT" || userRole === "ADMIN";

  const [data, setData] = useState<SerializedEquipmentList>(initialData);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<StatusFilter>("ALL");
  const [categoryFilter, setCategoryFilter] = useState("ALL");
  const [locationFilter, setLocationFilter] = useState("ALL");
  const [includeArchived, setIncludeArchived] = useState(false);
  const [page, setPage] = useState(initialData.page);
  const [isLoading, setIsLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [showCreateForm, setShowCreateForm] = useState(false);
  const isFirstRender = useRef(true);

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
    if (isFirstRender.current) {
      isFirstRender.current = false;
      return;
    }

    const controller = new AbortController();
    const timer = setTimeout(() => {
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
    }, 200);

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
    setSearch("");
    setStatusFilter("ALL");
    setCategoryFilter("ALL");
    setLocationFilter("ALL");
    setIncludeArchived(false);
    setPage(1);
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
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">
            Equipment Inventory
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Browse individual laboratory assets, inspect status, and access QR
            labels.
          </p>
        </div>

        {canManageEquipment ? (
          <div className="flex flex-wrap items-center gap-2">
            <Button variant="outline" asChild>
              <a href={inventoryExportHref} download="labledger-inventory.csv">
                <Download className="h-4 w-4" aria-hidden="true" />
                <span>Export CSV</span>
              </a>
            </Button>
            <Button
              type="button"
              onClick={() => {
                setShowCreateForm((prev) => !prev);
                setStatusMessage(null);
              }}
            >
              {showCreateForm ? (
                <>
                  <X className="h-4 w-4" aria-hidden="true" />
                  <span>Close Form</span>
                </>
              ) : (
                <>
                  <Plus className="h-4 w-4" aria-hidden="true" />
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
                  setStatusFilter(event.target.value as StatusFilter);
                  setPage(1);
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
                  setCategoryFilter(event.target.value);
                  setPage(1);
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
                  setLocationFilter(event.target.value);
                  setPage(1);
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
                      setIncludeArchived(event.target.checked);
                      setPage(1);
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

            <p className="text-xs text-slate-500">
              {data.total === 0
                ? "0 items"
                : `Showing ${startIndex}–${endIndex} of ${data.total} items`}
            </p>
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
          {isLoading ? (
            <div
              role="status"
              aria-label="Loading equipment inventory"
              className="flex items-center justify-center gap-2 py-12 text-sm text-slate-600"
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
            <>
              <div className="overflow-x-auto">
                <table className="w-full border-collapse text-left text-sm">
                  <thead>
                    <tr className="border-b bg-slate-50 text-xs uppercase tracking-wider text-slate-500">
                      <th scope="col" className="px-4 py-3 font-semibold">
                        Asset Code
                      </th>
                      <th scope="col" className="px-4 py-3 font-semibold">
                        Equipment
                      </th>
                      <th scope="col" className="px-4 py-3 font-semibold">
                        Category
                      </th>
                      <th scope="col" className="px-4 py-3 font-semibold">
                        Location
                      </th>
                      <th scope="col" className="px-4 py-3 font-semibold">
                        Status
                      </th>
                      <th
                        scope="col"
                        className="px-4 py-3 text-right font-semibold"
                      >
                        Details
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y">
                    {data.items.map((item) => (
                      <tr key={item.id} className="hover:bg-slate-50/70">
                        <td className="whitespace-nowrap px-4 py-3 font-mono text-xs font-semibold text-slate-900">
                          <Link
                            href={`/equipment/${item.id}`}
                            className="hover:text-primary hover:underline"
                          >
                            {item.assetCode}
                          </Link>
                        </td>

                        <td className="px-4 py-3">
                          <div className="flex flex-wrap items-center gap-2">
                            <Link
                              href={`/equipment/${item.id}`}
                              className="font-medium text-slate-900 hover:text-primary hover:underline"
                            >
                              {item.name}
                            </Link>
                            {item.isArchived ? (
                              <Badge
                                variant="secondary"
                                className="inline-flex items-center gap-1 text-xs"
                              >
                                <Archive
                                  className="h-3 w-3"
                                  aria-hidden="true"
                                />
                                <span>Archived</span>
                              </Badge>
                            ) : null}
                          </div>
                          {item.serialNumber ? (
                            <p className="text-xs text-slate-500">
                              S/N: {item.serialNumber}
                            </p>
                          ) : null}
                        </td>

                        <td className="whitespace-nowrap px-4 py-3 text-slate-700">
                          {item.category.name}
                        </td>

                        <td className="whitespace-nowrap px-4 py-3 text-slate-700">
                          {item.location.name}
                        </td>

                        <td className="whitespace-nowrap px-4 py-3">
                          <EquipmentStatusBadge status={item.status} />
                        </td>

                        <td className="whitespace-nowrap px-4 py-3 text-right">
                          <Button variant="outline" size="sm" asChild>
                            <Link href={`/equipment/${item.id}`}>View</Link>
                          </Button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              {totalPages > 1 ? (
                <div className="mt-4 flex items-center justify-between border-t pt-4">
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
            </>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
