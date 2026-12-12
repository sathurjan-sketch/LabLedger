"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { zodResolver } from "@hookform/resolvers/zod";
import { useForm } from "react-hook-form";
import {
  AlertCircle,
  Check,
  CheckCircle2,
  FolderTree,
  Loader2,
  MapPin,
  Pencil,
  Plus,
  Trash2,
  X,
} from "lucide-react";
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
import {
  createCategorySchema,
  createLocationSchema,
  updateCategorySchema,
  updateLocationSchema,
  type CreateCategoryInput,
  type CreateLocationInput,
  type UpdateCategoryInput,
  type UpdateLocationInput,
} from "@/lib/validations/taxonomy.schema";

export interface CategoryRow {
  id: string;
  name: string;
  description: string | null;
}

export interface LocationRow {
  id: string;
  name: string;
  building: string | null;
  room: string | null;
}

export interface TaxonomyManagerProps {
  initialCategories: CategoryRow[];
  initialLocations: LocationRow[];
}

type ActiveTab = "categories" | "locations";

interface ApiEnvelope<T> {
  data?: T;
  error?: { message?: string };
}

interface EditCategoryRowProps {
  category: CategoryRow;
  onSaved: (updated: CategoryRow) => void;
  onCancel: () => void;
  onError: (message: string) => void;
}

function EditCategoryRow({
  category,
  onSaved,
  onCancel,
  onError,
}: EditCategoryRowProps) {
  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<UpdateCategoryInput>({
    resolver: zodResolver(updateCategorySchema),
    defaultValues: {
      name: category.name,
      description: category.description ?? "",
    },
  });

  async function onSubmit(values: UpdateCategoryInput): Promise<void> {
    try {
      const response = await fetch(`/api/categories/${category.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(values),
      });
      const body = (await response.json()) as ApiEnvelope<CategoryRow>;
      if (!response.ok || !body.data) {
        onError(body.error?.message ?? "Failed to update category.");
        return;
      }
      onSaved(body.data);
    } catch {
      onError("Network error while updating category.");
    }
  }

  return (
    <form
      onSubmit={handleSubmit(onSubmit)}
      className="flex flex-col gap-3 rounded-md border bg-slate-50/70 p-3 sm:flex-row sm:items-start"
      noValidate
    >
      <div className="flex-1 space-y-2">
        <div>
          <label htmlFor={`edit-cat-name-${category.id}`} className="sr-only">
            Category name
          </label>
          <Input
            id={`edit-cat-name-${category.id}`}
            placeholder="Category name"
            disabled={isSubmitting}
            aria-invalid={Boolean(errors.name)}
            {...register("name")}
          />
          {errors.name ? (
            <p role="alert" className="mt-1 text-xs text-destructive">
              {errors.name.message}
            </p>
          ) : null}
        </div>
        <div>
          <label htmlFor={`edit-cat-desc-${category.id}`} className="sr-only">
            Description
          </label>
          <Input
            id={`edit-cat-desc-${category.id}`}
            placeholder="Description (optional)"
            disabled={isSubmitting}
            aria-invalid={Boolean(errors.description)}
            {...register("description")}
          />
          {errors.description ? (
            <p role="alert" className="mt-1 text-xs text-destructive">
              {errors.description.message}
            </p>
          ) : null}
        </div>
      </div>

      <div className="flex items-center gap-2">
        <Button type="submit" size="sm" disabled={isSubmitting}>
          {isSubmitting ? (
            <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
          ) : (
            <Check className="h-4 w-4" aria-hidden="true" />
          )}
          <span>Save</span>
        </Button>
        <Button
          type="button"
          size="sm"
          variant="outline"
          onClick={onCancel}
          disabled={isSubmitting}
        >
          <X className="h-4 w-4" aria-hidden="true" />
          <span>Cancel</span>
        </Button>
      </div>
    </form>
  );
}

interface EditLocationRowProps {
  location: LocationRow;
  onSaved: (updated: LocationRow) => void;
  onCancel: () => void;
  onError: (message: string) => void;
}

function EditLocationRow({
  location,
  onSaved,
  onCancel,
  onError,
}: EditLocationRowProps) {
  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<UpdateLocationInput>({
    resolver: zodResolver(updateLocationSchema),
    defaultValues: {
      name: location.name,
      building: location.building ?? "",
      room: location.room ?? "",
    },
  });

  async function onSubmit(values: UpdateLocationInput): Promise<void> {
    try {
      const response = await fetch(`/api/locations/${location.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(values),
      });
      const body = (await response.json()) as ApiEnvelope<LocationRow>;
      if (!response.ok || !body.data) {
        onError(body.error?.message ?? "Failed to update location.");
        return;
      }
      onSaved(body.data);
    } catch {
      onError("Network error while updating location.");
    }
  }

  return (
    <form
      onSubmit={handleSubmit(onSubmit)}
      className="flex flex-col gap-3 rounded-md border bg-slate-50/70 p-3 sm:flex-row sm:items-start"
      noValidate
    >
      <div className="grid flex-1 gap-2 sm:grid-cols-3">
        <div>
          <label htmlFor={`edit-loc-name-${location.id}`} className="sr-only">
            Location name
          </label>
          <Input
            id={`edit-loc-name-${location.id}`}
            placeholder="Location name"
            disabled={isSubmitting}
            aria-invalid={Boolean(errors.name)}
            {...register("name")}
          />
          {errors.name ? (
            <p role="alert" className="mt-1 text-xs text-destructive">
              {errors.name.message}
            </p>
          ) : null}
        </div>
        <div>
          <label
            htmlFor={`edit-loc-building-${location.id}`}
            className="sr-only"
          >
            Building
          </label>
          <Input
            id={`edit-loc-building-${location.id}`}
            placeholder="Building (optional)"
            disabled={isSubmitting}
            aria-invalid={Boolean(errors.building)}
            {...register("building")}
          />
          {errors.building ? (
            <p role="alert" className="mt-1 text-xs text-destructive">
              {errors.building.message}
            </p>
          ) : null}
        </div>
        <div>
          <label htmlFor={`edit-loc-room-${location.id}`} className="sr-only">
            Room
          </label>
          <Input
            id={`edit-loc-room-${location.id}`}
            placeholder="Room (optional)"
            disabled={isSubmitting}
            aria-invalid={Boolean(errors.room)}
            {...register("room")}
          />
          {errors.room ? (
            <p role="alert" className="mt-1 text-xs text-destructive">
              {errors.room.message}
            </p>
          ) : null}
        </div>
      </div>

      <div className="flex items-center gap-2">
        <Button type="submit" size="sm" disabled={isSubmitting}>
          {isSubmitting ? (
            <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
          ) : (
            <Check className="h-4 w-4" aria-hidden="true" />
          )}
          <span>Save</span>
        </Button>
        <Button
          type="button"
          size="sm"
          variant="outline"
          onClick={onCancel}
          disabled={isSubmitting}
        >
          <X className="h-4 w-4" aria-hidden="true" />
          <span>Cancel</span>
        </Button>
      </div>
    </form>
  );
}

export function TaxonomyManager({
  initialCategories,
  initialLocations,
}: TaxonomyManagerProps) {
  const router = useRouter();
  const [activeTab, setActiveTab] = useState<ActiveTab>("categories");
  const [categories, setCategories] =
    useState<CategoryRow[]>(initialCategories);
  const [locations, setLocations] = useState<LocationRow[]>(initialLocations);
  const [editingCategoryId, setEditingCategoryId] = useState<string | null>(
    null
  );
  const [editingLocationId, setEditingLocationId] = useState<string | null>(
    null
  );
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);

  const categoryForm = useForm<CreateCategoryInput>({
    resolver: zodResolver(createCategorySchema),
    defaultValues: { name: "", description: "" },
  });

  const locationForm = useForm<CreateLocationInput>({
    resolver: zodResolver(createLocationSchema),
    defaultValues: { name: "", building: "", room: "" },
  });

  function clearFeedback(): void {
    setErrorMessage(null);
    setStatusMessage(null);
  }

  async function onCreateCategory(values: CreateCategoryInput): Promise<void> {
    clearFeedback();
    try {
      const response = await fetch("/api/categories", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(values),
      });
      const body = (await response.json()) as ApiEnvelope<CategoryRow>;
      if (!response.ok || !body.data) {
        setErrorMessage(
          body.error?.message ?? "Could not create category."
        );
        return;
      }
      const createdRow = body.data;
      setCategories((prev) =>
        [...prev, createdRow].sort((a, b) => a.name.localeCompare(b.name))
      );
      categoryForm.reset({ name: "", description: "" });
      setStatusMessage(`Category "${createdRow.name}" added.`);
      router.refresh();
    } catch {
      setErrorMessage("Network error while creating category.");
    }
  }

  async function onDeleteCategory(category: CategoryRow): Promise<void> {
    clearFeedback();
    setDeletingId(category.id);
    try {
      const response = await fetch(`/api/categories/${category.id}`, {
        method: "DELETE",
      });
      const body = (await response.json()) as ApiEnvelope<{
        deleted: boolean;
        id: string;
      }>;
      if (!response.ok) {
        setErrorMessage(
          body.error?.message ?? "Could not delete category."
        );
        return;
      }
      setCategories((prev) => prev.filter((item) => item.id !== category.id));
      setConfirmDeleteId(null);
      setStatusMessage(`Category "${category.name}" deleted.`);
      router.refresh();
    } catch {
      setErrorMessage("Network error while deleting category.");
    } finally {
      setDeletingId(null);
    }
  }

  async function onCreateLocation(values: CreateLocationInput): Promise<void> {
    clearFeedback();
    try {
      const response = await fetch("/api/locations", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(values),
      });
      const body = (await response.json()) as ApiEnvelope<LocationRow>;
      if (!response.ok || !body.data) {
        setErrorMessage(
          body.error?.message ?? "Could not create lab location."
        );
        return;
      }
      const createdRow = body.data;
      setLocations((prev) =>
        [...prev, createdRow].sort((a, b) => a.name.localeCompare(b.name))
      );
      locationForm.reset({ name: "", building: "", room: "" });
      setStatusMessage(`Lab location "${createdRow.name}" added.`);
      router.refresh();
    } catch {
      setErrorMessage("Network error while creating lab location.");
    }
  }

  async function onDeleteLocation(location: LocationRow): Promise<void> {
    clearFeedback();
    setDeletingId(location.id);
    try {
      const response = await fetch(`/api/locations/${location.id}`, {
        method: "DELETE",
      });
      const body = (await response.json()) as ApiEnvelope<{
        deleted: boolean;
        id: string;
      }>;
      if (!response.ok) {
        setErrorMessage(
          body.error?.message ?? "Could not delete lab location."
        );
        return;
      }
      setLocations((prev) => prev.filter((item) => item.id !== location.id));
      setConfirmDeleteId(null);
      setStatusMessage(`Lab location "${location.name}" deleted.`);
      router.refresh();
    } catch {
      setErrorMessage("Network error while deleting lab location.");
    } finally {
      setDeletingId(null);
    }
  }

  return (
    <div className="space-y-6">
      <div
        role="tablist"
        aria-label="Taxonomy sections"
        className="inline-flex rounded-[6px] border border-[#E1E6ED] bg-white p-1"
      >
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === "categories"}
          onClick={() => {
            setActiveTab("categories");
            setConfirmDeleteId(null);
            clearFeedback();
          }}
          className={`inline-flex items-center gap-2 rounded-[4px] px-3.5 py-1.5 text-xs font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#356AE6]/25 ${
            activeTab === "categories"
              ? "bg-[#356AE6] text-white"
              : "text-[#64748B] hover:text-[#172335]"
          }`}
        >
          <FolderTree className="h-3.5 w-3.5" aria-hidden="true" />
          <span>Categories ({categories.length})</span>
        </button>

        <button
          type="button"
          role="tab"
          aria-selected={activeTab === "locations"}
          onClick={() => {
            setActiveTab("locations");
            setConfirmDeleteId(null);
            clearFeedback();
          }}
          className={`inline-flex items-center gap-2 rounded-[4px] px-3.5 py-1.5 text-xs font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#356AE6]/25 ${
            activeTab === "locations"
              ? "bg-[#356AE6] text-white"
              : "text-[#64748B] hover:text-[#172335]"
          }`}
        >
          <MapPin className="h-3.5 w-3.5" aria-hidden="true" />
          <span>Lab Locations ({locations.length})</span>
        </button>
      </div>

      {errorMessage ? (
        <div
          role="alert"
          className="flex items-start gap-2 rounded-[6px] border border-[#C44747]/30 bg-[#C44747]/10 px-4 py-3 text-sm text-[#C44747]"
        >
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
          <span>{errorMessage}</span>
        </div>
      ) : null}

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

      {activeTab === "categories" ? (
        <div className="space-y-6">
          <Card className="bg-white">
            <CardHeader>
              <CardTitle className="text-lg">Add Equipment Category</CardTitle>
              <CardDescription>
                Group instruments and tools (for example, Oscilloscopes,
                Microcontrollers, Power Supplies).
              </CardDescription>
            </CardHeader>
            <CardContent>
              <form
                onSubmit={categoryForm.handleSubmit(onCreateCategory)}
                className="grid gap-4 sm:grid-cols-12"
                noValidate
              >
                <div className="space-y-1.5 sm:col-span-4">
                  <label
                    htmlFor="new-category-name"
                    className="text-sm font-medium text-slate-900"
                  >
                    Category Name
                  </label>
                  <Input
                    id="new-category-name"
                    placeholder="e.g., Oscilloscopes"
                    disabled={categoryForm.formState.isSubmitting}
                    aria-invalid={Boolean(categoryForm.formState.errors.name)}
                    {...categoryForm.register("name")}
                  />
                  {categoryForm.formState.errors.name ? (
                    <p role="alert" className="text-xs text-destructive">
                      {categoryForm.formState.errors.name.message}
                    </p>
                  ) : null}
                </div>

                <div className="space-y-1.5 sm:col-span-6">
                  <label
                    htmlFor="new-category-description"
                    className="text-sm font-medium text-slate-900"
                  >
                    Description (optional)
                  </label>
                  <Input
                    id="new-category-description"
                    placeholder="Short description of equipment in this category"
                    disabled={categoryForm.formState.isSubmitting}
                    aria-invalid={Boolean(
                      categoryForm.formState.errors.description
                    )}
                    {...categoryForm.register("description")}
                  />
                  {categoryForm.formState.errors.description ? (
                    <p role="alert" className="text-xs text-destructive">
                      {categoryForm.formState.errors.description.message}
                    </p>
                  ) : null}
                </div>

                <div className="flex items-end sm:col-span-2">
                  <Button
                    type="submit"
                    className="w-full"
                    disabled={categoryForm.formState.isSubmitting}
                  >
                    {categoryForm.formState.isSubmitting ? (
                      <Loader2
                        className="h-4 w-4 animate-spin"
                        aria-hidden="true"
                      />
                    ) : (
                      <Plus className="h-4 w-4" aria-hidden="true" />
                    )}
                    <span>Add</span>
                  </Button>
                </div>
              </form>
            </CardContent>
          </Card>

          <Card className="bg-white">
            <CardHeader>
              <CardTitle className="text-lg">
                Equipment Categories ({categories.length})
              </CardTitle>
            </CardHeader>
            <CardContent>
              {categories.length === 0 ? (
                <EmptyState
                  icon={<FolderTree className="h-6 w-6" aria-hidden="true" />}
                  title="No categories created yet"
                  description="Add your first equipment category above so lab assistants can classify inventory items."
                />
              ) : (
                <ul className="divide-y divide-[#E1E6ED]/80">
                  {categories.map((category) => (
                    <li key={category.id} className="py-3 first:pt-0 last:pb-0">
                      {editingCategoryId === category.id ? (
                        <EditCategoryRow
                          category={category}
                          onSaved={(updated) => {
                            setCategories((prev) =>
                              prev
                                .map((item) =>
                                  item.id === updated.id ? updated : item
                                )
                                .sort((a, b) => a.name.localeCompare(b.name))
                            );
                            setEditingCategoryId(null);
                            setErrorMessage(null);
                            setStatusMessage(
                              `Category "${updated.name}" updated.`
                            );
                            router.refresh();
                          }}
                          onCancel={() => setEditingCategoryId(null)}
                          onError={(message) => setErrorMessage(message)}
                        />
                      ) : (
                        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                          <div>
                            <p className="font-medium text-slate-900">
                              {category.name}
                            </p>
                            <p className="text-sm text-slate-500">
                              {category.description ?? "No description"}
                            </p>
                          </div>

                          <div className="flex items-center gap-2">
                            {confirmDeleteId === category.id ? (
                              <>
                                <Button
                                  type="button"
                                  size="sm"
                                  variant="destructive"
                                  disabled={deletingId === category.id}
                                  onClick={() => void onDeleteCategory(category)}
                                >
                                  {deletingId === category.id ? (
                                    <Loader2
                                      className="h-3.5 w-3.5 animate-spin"
                                      aria-hidden="true"
                                    />
                                  ) : null}
                                  <span>Confirm Delete</span>
                                </Button>
                                <Button
                                  type="button"
                                  size="sm"
                                  variant="outline"
                                  disabled={deletingId === category.id}
                                  onClick={() => setConfirmDeleteId(null)}
                                >
                                  Cancel
                                </Button>
                              </>
                            ) : (
                              <>
                                <Button
                                  type="button"
                                  size="sm"
                                  variant="outline"
                                  onClick={() => {
                                    setEditingCategoryId(category.id);
                                    setConfirmDeleteId(null);
                                    clearFeedback();
                                  }}
                                >
                                  <Pencil
                                    className="h-3.5 w-3.5"
                                    aria-hidden="true"
                                  />
                                  <span>Edit</span>
                                </Button>
                                <Button
                                  type="button"
                                  size="sm"
                                  variant="ghost"
                                  className="text-destructive hover:bg-destructive/10 hover:text-destructive"
                                  onClick={() => {
                                    setConfirmDeleteId(category.id);
                                    clearFeedback();
                                  }}
                                >
                                  <Trash2
                                    className="h-3.5 w-3.5"
                                    aria-hidden="true"
                                  />
                                  <span>Delete</span>
                                </Button>
                              </>
                            )}
                          </div>
                        </div>
                      )}
                    </li>
                  ))}
                </ul>
              )}
            </CardContent>
          </Card>
        </div>
      ) : (
        <div className="space-y-6">
          <Card className="bg-white">
            <CardHeader>
              <CardTitle className="text-lg">Add Lab Location</CardTitle>
              <CardDescription>
                Define laboratory rooms, storage shelves, or benches (for
                example, Lab A, Bench 3).
              </CardDescription>
            </CardHeader>
            <CardContent>
              <form
                onSubmit={locationForm.handleSubmit(onCreateLocation)}
                className="grid gap-4 sm:grid-cols-12"
                noValidate
              >
                <div className="space-y-1.5 sm:col-span-4">
                  <label
                    htmlFor="new-location-name"
                    className="text-sm font-medium text-slate-900"
                  >
                    Location Name
                  </label>
                  <Input
                    id="new-location-name"
                    placeholder="e.g., Electronics Lab A"
                    disabled={locationForm.formState.isSubmitting}
                    aria-invalid={Boolean(locationForm.formState.errors.name)}
                    {...locationForm.register("name")}
                  />
                  {locationForm.formState.errors.name ? (
                    <p role="alert" className="text-xs text-destructive">
                      {locationForm.formState.errors.name.message}
                    </p>
                  ) : null}
                </div>

                <div className="space-y-1.5 sm:col-span-4">
                  <label
                    htmlFor="new-location-building"
                    className="text-sm font-medium text-slate-900"
                  >
                    Building (optional)
                  </label>
                  <Input
                    id="new-location-building"
                    placeholder="e.g., Engineering Hall"
                    disabled={locationForm.formState.isSubmitting}
                    aria-invalid={Boolean(
                      locationForm.formState.errors.building
                    )}
                    {...locationForm.register("building")}
                  />
                  {locationForm.formState.errors.building ? (
                    <p role="alert" className="text-xs text-destructive">
                      {locationForm.formState.errors.building.message}
                    </p>
                  ) : null}
                </div>

                <div className="space-y-1.5 sm:col-span-2">
                  <label
                    htmlFor="new-location-room"
                    className="text-sm font-medium text-slate-900"
                  >
                    Room (optional)
                  </label>
                  <Input
                    id="new-location-room"
                    placeholder="e.g., 204"
                    disabled={locationForm.formState.isSubmitting}
                    aria-invalid={Boolean(locationForm.formState.errors.room)}
                    {...locationForm.register("room")}
                  />
                  {locationForm.formState.errors.room ? (
                    <p role="alert" className="text-xs text-destructive">
                      {locationForm.formState.errors.room.message}
                    </p>
                  ) : null}
                </div>

                <div className="flex items-end sm:col-span-2">
                  <Button
                    type="submit"
                    className="w-full"
                    disabled={locationForm.formState.isSubmitting}
                  >
                    {locationForm.formState.isSubmitting ? (
                      <Loader2
                        className="h-4 w-4 animate-spin"
                        aria-hidden="true"
                      />
                    ) : (
                      <Plus className="h-4 w-4" aria-hidden="true" />
                    )}
                    <span>Add</span>
                  </Button>
                </div>
              </form>
            </CardContent>
          </Card>

          <Card className="bg-white">
            <CardHeader>
              <CardTitle className="text-lg">
                Lab Locations ({locations.length})
              </CardTitle>
            </CardHeader>
            <CardContent>
              {locations.length === 0 ? (
                <EmptyState
                  icon={<MapPin className="h-6 w-6" aria-hidden="true" />}
                  title="No lab locations created yet"
                  description="Add rooms, benches, or storage cabinets above so equipment can be tracked by physical location."
                />
              ) : (
                <ul className="divide-y divide-[#E1E6ED]/80">
                  {locations.map((location) => (
                    <li key={location.id} className="py-3 first:pt-0 last:pb-0">
                      {editingLocationId === location.id ? (
                        <EditLocationRow
                          location={location}
                          onSaved={(updated) => {
                            setLocations((prev) =>
                              prev
                                .map((item) =>
                                  item.id === updated.id ? updated : item
                                )
                                .sort((a, b) => a.name.localeCompare(b.name))
                            );
                            setEditingLocationId(null);
                            setErrorMessage(null);
                            setStatusMessage(
                              `Lab location "${updated.name}" updated.`
                            );
                            router.refresh();
                          }}
                          onCancel={() => setEditingLocationId(null)}
                          onError={(message) => setErrorMessage(message)}
                        />
                      ) : (
                        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                          <div>
                            <p className="font-medium text-slate-900">
                              {location.name}
                            </p>
                            <p className="text-sm text-slate-500">
                              {[
                                location.building
                                  ? `Building: ${location.building}`
                                  : null,
                                location.room ? `Room: ${location.room}` : null,
                              ]
                                .filter(Boolean)
                                .join(" · ") || "No building or room specified"}
                            </p>
                          </div>

                          <div className="flex items-center gap-2">
                            {confirmDeleteId === location.id ? (
                              <>
                                <Button
                                  type="button"
                                  size="sm"
                                  variant="destructive"
                                  disabled={deletingId === location.id}
                                  onClick={() => void onDeleteLocation(location)}
                                >
                                  {deletingId === location.id ? (
                                    <Loader2
                                      className="h-3.5 w-3.5 animate-spin"
                                      aria-hidden="true"
                                    />
                                  ) : null}
                                  <span>Confirm Delete</span>
                                </Button>
                                <Button
                                  type="button"
                                  size="sm"
                                  variant="outline"
                                  disabled={deletingId === location.id}
                                  onClick={() => setConfirmDeleteId(null)}
                                >
                                  Cancel
                                </Button>
                              </>
                            ) : (
                              <>
                                <Button
                                  type="button"
                                  size="sm"
                                  variant="outline"
                                  onClick={() => {
                                    setEditingLocationId(location.id);
                                    setConfirmDeleteId(null);
                                    clearFeedback();
                                  }}
                                >
                                  <Pencil
                                    className="h-3.5 w-3.5"
                                    aria-hidden="true"
                                  />
                                  <span>Edit</span>
                                </Button>
                                <Button
                                  type="button"
                                  size="sm"
                                  variant="ghost"
                                  className="text-destructive hover:bg-destructive/10 hover:text-destructive"
                                  onClick={() => {
                                    setConfirmDeleteId(location.id);
                                    clearFeedback();
                                  }}
                                >
                                  <Trash2
                                    className="h-3.5 w-3.5"
                                    aria-hidden="true"
                                  />
                                  <span>Delete</span>
                                </Button>
                              </>
                            )}
                          </div>
                        </div>
                      )}
                    </li>
                  ))}
                </ul>
              )}
            </CardContent>
          </Card>
        </div>
      )}
    </div>
  );
}
