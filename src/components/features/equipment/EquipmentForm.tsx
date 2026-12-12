"use client";

import { useState } from "react";
import { zodResolver } from "@hookform/resolvers/zod";
import type { EquipmentStatus } from "@prisma/client";
import { useForm } from "react-hook-form";
import { AlertCircle, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  createEquipmentSchema,
  updateEquipmentSchema,
  type CreateEquipmentInput,
  type UpdateEquipmentInput,
} from "@/lib/validations/equipment.schema";

export interface TaxonomySelectOption {
  id: string;
  name: string;
}

export interface EquipmentItemDto {
  id: string;
  assetCode: string;
  name: string;
  serialNumber: string | null;
  description: string | null;
  status: EquipmentStatus;
  isArchived: boolean;
  categoryId: string;
  locationId: string;
  createdAt: string;
  updatedAt: string;
  category: {
    id: string;
    name: string;
    description: string | null;
  };
  location: {
    id: string;
    name: string;
    building: string | null;
    room: string | null;
  };
}

interface ApiEnvelope<T> {
  data?: T;
  error?: { message?: string };
}

interface CreateFormProps {
  mode: "create";
  categories: ReadonlyArray<TaxonomySelectOption>;
  locations: ReadonlyArray<TaxonomySelectOption>;
  onSuccess: (equipment: EquipmentItemDto) => void;
  onCancel?: () => void;
}

interface EditFormProps {
  mode: "edit";
  equipment: EquipmentItemDto;
  categories: ReadonlyArray<TaxonomySelectOption>;
  locations: ReadonlyArray<TaxonomySelectOption>;
  onSuccess: (equipment: EquipmentItemDto) => void;
  onCancel?: () => void;
}

export type EquipmentFormProps = CreateFormProps | EditFormProps;

const SELECT_CLASS_NAME =
  "flex h-9 w-full rounded-[6px] border border-[#E1E6ED] bg-white px-3 py-1 text-sm text-[#172335] focus-visible:border-[#356AE6] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#356AE6]/25 disabled:cursor-not-allowed disabled:opacity-50";

const TEXTAREA_CLASS_NAME =
  "flex min-h-[88px] w-full rounded-[6px] border border-[#E1E6ED] bg-white px-3 py-2 text-sm text-[#172335] placeholder:text-[#64748B]/75 focus-visible:border-[#356AE6] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#356AE6]/25 disabled:cursor-not-allowed disabled:opacity-50";

function CreateEquipmentFormInner({
  categories,
  locations,
  onSuccess,
  onCancel,
}: Omit<CreateFormProps, "mode">) {
  const [serverError, setServerError] = useState<string | null>(null);

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<CreateEquipmentInput>({
    resolver: zodResolver(createEquipmentSchema),
    defaultValues: {
      assetCode: "",
      name: "",
      serialNumber: "",
      description: "",
      categoryId: categories[0]?.id ?? "",
      locationId: locations[0]?.id ?? "",
    },
  });

  async function onSubmit(values: CreateEquipmentInput): Promise<void> {
    setServerError(null);
    try {
      const response = await fetch("/api/equipment", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(values),
      });
      const body = (await response.json()) as ApiEnvelope<EquipmentItemDto>;

      if (!response.ok || !body.data) {
        setServerError(
          body.error?.message ?? "Could not add equipment item."
        );
        return;
      }

      reset({
        assetCode: "",
        name: "",
        serialNumber: "",
        description: "",
        categoryId: categories[0]?.id ?? "",
        locationId: locations[0]?.id ?? "",
      });
      onSuccess(body.data);
    } catch {
      setServerError("Network error while adding equipment item.");
    }
  }

  const missingTaxonomy = categories.length === 0 || locations.length === 0;

  return (
    <form onSubmit={handleSubmit(onSubmit)} className="space-y-4" noValidate>
      {missingTaxonomy ? (
        <div
          role="alert"
          className="flex items-start gap-2 rounded-md border border-amber-300 bg-amber-50 px-3 py-2 text-sm text-amber-900"
        >
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
          <span>
            At least one category and one lab location must exist before adding
            equipment. Ask an Admin to configure Categories &amp; Locations.
          </span>
        </div>
      ) : null}

      <div className="grid gap-4 sm:grid-cols-2">
        <div className="space-y-1.5">
          <label
            htmlFor="create-asset-code"
            className="text-sm font-medium text-slate-900"
          >
            Asset ID
          </label>
          <Input
            id="create-asset-code"
            placeholder="e.g., OSC-001"
            disabled={isSubmitting || missingTaxonomy}
            aria-invalid={Boolean(errors.assetCode)}
            {...register("assetCode")}
          />
          {errors.assetCode ? (
            <p role="alert" className="text-xs text-destructive">
              {errors.assetCode.message}
            </p>
          ) : null}
        </div>

        <div className="space-y-1.5">
          <label
            htmlFor="create-equipment-name"
            className="text-sm font-medium text-slate-900"
          >
            Equipment Name
          </label>
          <Input
            id="create-equipment-name"
            placeholder="e.g., Tektronix TBS1052C Oscilloscope"
            disabled={isSubmitting || missingTaxonomy}
            aria-invalid={Boolean(errors.name)}
            {...register("name")}
          />
          {errors.name ? (
            <p role="alert" className="text-xs text-destructive">
              {errors.name.message}
            </p>
          ) : null}
        </div>

        <div className="space-y-1.5">
          <label
            htmlFor="create-serial-number"
            className="text-sm font-medium text-slate-900"
          >
            Serial Number (optional)
          </label>
          <Input
            id="create-serial-number"
            placeholder="e.g., C012345"
            disabled={isSubmitting || missingTaxonomy}
            aria-invalid={Boolean(errors.serialNumber)}
            {...register("serialNumber")}
          />
          {errors.serialNumber ? (
            <p role="alert" className="text-xs text-destructive">
              {errors.serialNumber.message}
            </p>
          ) : null}
        </div>

        <div className="space-y-1.5">
          <label
            htmlFor="create-category"
            className="text-sm font-medium text-slate-900"
          >
            Category
          </label>
          <select
            id="create-category"
            disabled={isSubmitting || missingTaxonomy}
            aria-invalid={Boolean(errors.categoryId)}
            className={SELECT_CLASS_NAME}
            {...register("categoryId")}
          >
            {categories.length === 0 ? (
              <option value="">No categories available</option>
            ) : null}
            {categories.map((category) => (
              <option key={category.id} value={category.id}>
                {category.name}
              </option>
            ))}
          </select>
          {errors.categoryId ? (
            <p role="alert" className="text-xs text-destructive">
              {errors.categoryId.message}
            </p>
          ) : null}
        </div>

        <div className="space-y-1.5 sm:col-span-2">
          <label
            htmlFor="create-location"
            className="text-sm font-medium text-slate-900"
          >
            Laboratory Location
          </label>
          <select
            id="create-location"
            disabled={isSubmitting || missingTaxonomy}
            aria-invalid={Boolean(errors.locationId)}
            className={SELECT_CLASS_NAME}
            {...register("locationId")}
          >
            {locations.length === 0 ? (
              <option value="">No lab locations available</option>
            ) : null}
            {locations.map((location) => (
              <option key={location.id} value={location.id}>
                {location.name}
              </option>
            ))}
          </select>
          {errors.locationId ? (
            <p role="alert" className="text-xs text-destructive">
              {errors.locationId.message}
            </p>
          ) : null}
        </div>

        <div className="space-y-1.5 sm:col-span-2">
          <label
            htmlFor="create-description"
            className="text-sm font-medium text-slate-900"
          >
            Description / Condition Notes (optional)
          </label>
          <textarea
            id="create-description"
            placeholder="Key specs, accessories included, or initial condition notes"
            disabled={isSubmitting || missingTaxonomy}
            aria-invalid={Boolean(errors.description)}
            className={TEXTAREA_CLASS_NAME}
            {...register("description")}
          />
          {errors.description ? (
            <p role="alert" className="text-xs text-destructive">
              {errors.description.message}
            </p>
          ) : null}
        </div>
      </div>

      {serverError ? (
        <div
          role="alert"
          className="flex items-start gap-2 rounded-md border border-destructive/30 bg-destructive/10 px-3 py-2 text-sm text-destructive"
        >
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
          <span>{serverError}</span>
        </div>
      ) : null}

      <div className="flex flex-wrap items-center justify-end gap-2">
        {onCancel ? (
          <Button
            type="button"
            variant="outline"
            onClick={onCancel}
            disabled={isSubmitting}
          >
            Cancel
          </Button>
        ) : null}
        <Button type="submit" disabled={isSubmitting || missingTaxonomy}>
          {isSubmitting ? (
            <>
              <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
              <span>Saving...</span>
            </>
          ) : (
            <span>Add Equipment</span>
          )}
        </Button>
      </div>
    </form>
  );
}

function EditEquipmentFormInner({
  equipment,
  categories,
  locations,
  onSuccess,
  onCancel,
}: Omit<EditFormProps, "mode">) {
  const [serverError, setServerError] = useState<string | null>(null);
  const isBorrowed = equipment.status === "BORROWED";

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<UpdateEquipmentInput>({
    resolver: zodResolver(updateEquipmentSchema),
    defaultValues: {
      assetCode: equipment.assetCode,
      name: equipment.name,
      serialNumber: equipment.serialNumber ?? "",
      description: equipment.description ?? "",
      categoryId: equipment.categoryId,
      locationId: equipment.locationId,
      status:
        equipment.status === "BORROWED" ? undefined : equipment.status,
    },
  });

  async function onSubmit(values: UpdateEquipmentInput): Promise<void> {
    setServerError(null);
    const payload: UpdateEquipmentInput = {
      ...values,
      ...(isBorrowed ? { status: undefined } : {}),
    };

    try {
      const response = await fetch(`/api/equipment/${equipment.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const body = (await response.json()) as ApiEnvelope<EquipmentItemDto>;

      if (!response.ok || !body.data) {
        setServerError(
          body.error?.message ?? "Could not update equipment item."
        );
        return;
      }

      onSuccess(body.data);
    } catch {
      setServerError("Network error while updating equipment item.");
    }
  }

  return (
    <form onSubmit={handleSubmit(onSubmit)} className="space-y-4" noValidate>
      <div className="grid gap-4 sm:grid-cols-2">
        <div className="space-y-1.5">
          <label
            htmlFor="edit-asset-code"
            className="text-sm font-medium text-slate-900"
          >
            Asset ID
          </label>
          <Input
            id="edit-asset-code"
            disabled={isSubmitting}
            aria-invalid={Boolean(errors.assetCode)}
            {...register("assetCode")}
          />
          {errors.assetCode ? (
            <p role="alert" className="text-xs text-destructive">
              {errors.assetCode.message}
            </p>
          ) : null}
        </div>

        <div className="space-y-1.5">
          <label
            htmlFor="edit-equipment-name"
            className="text-sm font-medium text-slate-900"
          >
            Equipment Name
          </label>
          <Input
            id="edit-equipment-name"
            disabled={isSubmitting}
            aria-invalid={Boolean(errors.name)}
            {...register("name")}
          />
          {errors.name ? (
            <p role="alert" className="text-xs text-destructive">
              {errors.name.message}
            </p>
          ) : null}
        </div>

        <div className="space-y-1.5">
          <label
            htmlFor="edit-serial-number"
            className="text-sm font-medium text-slate-900"
          >
            Serial Number (optional)
          </label>
          <Input
            id="edit-serial-number"
            disabled={isSubmitting}
            aria-invalid={Boolean(errors.serialNumber)}
            {...register("serialNumber")}
          />
          {errors.serialNumber ? (
            <p role="alert" className="text-xs text-destructive">
              {errors.serialNumber.message}
            </p>
          ) : null}
        </div>

        <div className="space-y-1.5">
          <label
            htmlFor="edit-status"
            className="text-sm font-medium text-slate-900"
          >
            Equipment Condition
          </label>
          {isBorrowed ? (
            <>
              <select
                id="edit-status"
                disabled
                value="BORROWED"
                className={SELECT_CLASS_NAME}
              >
                <option value="BORROWED">Borrowed</option>
              </select>
              <p className="text-xs text-slate-500">
                Status cannot be edited manually while this item is borrowed.
                Complete the return workflow to update status.
              </p>
            </>
          ) : (
            <>
              <select
                id="edit-status"
                disabled={isSubmitting}
                aria-invalid={Boolean(errors.status)}
                className={SELECT_CLASS_NAME}
                {...register("status")}
              >
                <option value="AVAILABLE">Available</option>
                <option value="DAMAGED">Damaged</option>
                <option value="IN_MAINTENANCE">In Maintenance</option>
              </select>
              {errors.status ? (
                <p role="alert" className="text-xs text-destructive">
                  {errors.status.message}
                </p>
              ) : null}
            </>
          )}
        </div>

        <div className="space-y-1.5">
          <label
            htmlFor="edit-category"
            className="text-sm font-medium text-slate-900"
          >
            Category
          </label>
          <select
            id="edit-category"
            disabled={isSubmitting}
            aria-invalid={Boolean(errors.categoryId)}
            className={SELECT_CLASS_NAME}
            {...register("categoryId")}
          >
            {categories.map((category) => (
              <option key={category.id} value={category.id}>
                {category.name}
              </option>
            ))}
          </select>
          {errors.categoryId ? (
            <p role="alert" className="text-xs text-destructive">
              {errors.categoryId.message}
            </p>
          ) : null}
        </div>

        <div className="space-y-1.5">
          <label
            htmlFor="edit-location"
            className="text-sm font-medium text-slate-900"
          >
            Laboratory Location
          </label>
          <select
            id="edit-location"
            disabled={isSubmitting}
            aria-invalid={Boolean(errors.locationId)}
            className={SELECT_CLASS_NAME}
            {...register("locationId")}
          >
            {locations.map((location) => (
              <option key={location.id} value={location.id}>
                {location.name}
              </option>
            ))}
          </select>
          {errors.locationId ? (
            <p role="alert" className="text-xs text-destructive">
              {errors.locationId.message}
            </p>
          ) : null}
        </div>

        <div className="space-y-1.5 sm:col-span-2">
          <label
            htmlFor="edit-description"
            className="text-sm font-medium text-slate-900"
          >
            Description / Condition Notes (optional)
          </label>
          <textarea
            id="edit-description"
            disabled={isSubmitting}
            aria-invalid={Boolean(errors.description)}
            className={TEXTAREA_CLASS_NAME}
            {...register("description")}
          />
          {errors.description ? (
            <p role="alert" className="text-xs text-destructive">
              {errors.description.message}
            </p>
          ) : null}
        </div>
      </div>

      {serverError ? (
        <div
          role="alert"
          className="flex items-start gap-2 rounded-md border border-destructive/30 bg-destructive/10 px-3 py-2 text-sm text-destructive"
        >
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
          <span>{serverError}</span>
        </div>
      ) : null}

      <div className="flex flex-wrap items-center justify-end gap-2">
        {onCancel ? (
          <Button
            type="button"
            variant="outline"
            onClick={onCancel}
            disabled={isSubmitting}
          >
            Cancel
          </Button>
        ) : null}
        <Button type="submit" disabled={isSubmitting}>
          {isSubmitting ? (
            <>
              <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
              <span>Saving...</span>
            </>
          ) : (
            <span>Save Changes</span>
          )}
        </Button>
      </div>
    </form>
  );
}

export function EquipmentForm(props: EquipmentFormProps) {
  if (props.mode === "create") {
    return (
      <CreateEquipmentFormInner
        categories={props.categories}
        locations={props.locations}
        onSuccess={props.onSuccess}
        onCancel={props.onCancel}
      />
    );
  }

  return (
    <EditEquipmentFormInner
      equipment={props.equipment}
      categories={props.categories}
      locations={props.locations}
      onSuccess={props.onSuccess}
      onCancel={props.onCancel}
    />
  );
}
