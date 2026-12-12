"use client";

import { useState } from "react";
import { zodResolver } from "@hookform/resolvers/zod";
import type { EquipmentStatus } from "@prisma/client";
import { AlertCircle, Loader2 } from "lucide-react";
import { useForm } from "react-hook-form";
import { Button } from "@/components/ui/button";
import {
  createDamageReportSchema,
  type CreateDamageReportInput,
} from "@/lib/validations/maintenance.schema";

export interface MaintenanceEquipmentOption {
  id: string;
  assetCode: string;
  name: string;
  locationName: string;
  status: EquipmentStatus;
}

export interface DamageReportFormProps {
  equipmentList: ReadonlyArray<MaintenanceEquipmentOption>;
  defaultEquipmentId?: string;
  onSuccess: () => void;
  onCancel?: () => void;
}

interface CreateDamageApiResponse {
  data?: { id: string };
  error?: { message?: string };
}

export function DamageReportForm({
  equipmentList,
  defaultEquipmentId,
  onSuccess,
  onCancel,
}: DamageReportFormProps) {
  const [serverError, setServerError] = useState<string | null>(null);

  const initialEquipmentId =
    defaultEquipmentId &&
    equipmentList.some((item) => item.id === defaultEquipmentId)
      ? defaultEquipmentId
      : "";

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<CreateDamageReportInput>({
    resolver: zodResolver(createDamageReportSchema),
    defaultValues: {
      equipmentId: initialEquipmentId,
      description: "",
    },
  });

  async function onSubmit(values: CreateDamageReportInput): Promise<void> {
    setServerError(null);

    try {
      const response = await fetch("/api/damage-reports", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(values),
      });

      const body = (await response.json()) as CreateDamageApiResponse;
      if (!response.ok || !body.data) {
        setServerError(
          body.error?.message ?? "Could not submit damage report."
        );
        return;
      }

      reset({ equipmentId: "", description: "" });
      onSuccess();
    } catch {
      setServerError("Network error while submitting damage report.");
    }
  }

  return (
    <form
      onSubmit={handleSubmit(onSubmit)}
      className="space-y-4"
      noValidate
    >
      {serverError ? (
        <div
          role="alert"
          className="flex items-start gap-2 rounded-md border border-destructive/30 bg-destructive/10 px-4 py-3 text-sm text-destructive"
        >
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
          <span>{serverError}</span>
        </div>
      ) : null}

      <div className="space-y-1.5">
        <label
          htmlFor="damage-equipment"
          className="text-sm font-medium text-slate-900"
        >
          Equipment Item
        </label>
        <select
          id="damage-equipment"
          aria-invalid={Boolean(errors.equipmentId)}
          disabled={isSubmitting}
          className="flex h-9 w-full rounded-[6px] border border-[#E1E6ED] bg-white px-3 py-1 text-sm text-[#172335] focus-visible:border-[#356AE6] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#356AE6]/25"
          {...register("equipmentId")}
        >
          <option value="">Select an equipment item...</option>
          {equipmentList.map((item) => (
            <option key={item.id} value={item.id}>
              {item.assetCode} — {item.name} ({item.locationName})
            </option>
          ))}
        </select>
        {errors.equipmentId ? (
          <p className="text-xs text-destructive" role="alert">
            {errors.equipmentId.message}
          </p>
        ) : null}
      </div>

      <div className="space-y-1.5">
        <label
          htmlFor="damage-description"
          className="text-sm font-medium text-slate-900"
        >
          Fault / Damage Description
        </label>
        <textarea
          id="damage-description"
          rows={4}
          aria-invalid={Boolean(errors.description)}
          disabled={isSubmitting}
          placeholder="Describe what is damaged, malfunctioning, or missing (5–1000 characters)..."
          className="flex w-full rounded-[6px] border border-[#E1E6ED] bg-white px-3 py-2 text-sm text-[#172335] placeholder:text-[#64748B]/75 focus-visible:border-[#356AE6] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#356AE6]/25"
          {...register("description")}
        />
        {errors.description ? (
          <p className="text-xs text-destructive" role="alert">
            {errors.description.message}
          </p>
        ) : null}
      </div>

      <div className="flex flex-wrap items-center gap-2 pt-1">
        <Button type="submit" disabled={isSubmitting}>
          {isSubmitting ? (
            <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
          ) : null}
          <span>{isSubmitting ? "Submitting..." : "Submit Damage Report"}</span>
        </Button>
        {onCancel ? (
          <Button
            type="button"
            variant="outline"
            disabled={isSubmitting}
            onClick={onCancel}
          >
            Cancel
          </Button>
        ) : null}
      </div>
    </form>
  );
}
