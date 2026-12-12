"use client";

import { useMemo, useState } from "react";
import { zodResolver } from "@hookform/resolvers/zod";
import { useForm } from "react-hook-form";
import { z } from "zod";
import { AlertCircle, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { MAX_BORROW_WINDOW_MS } from "@/lib/validations/borrowing.schema";

export interface AvailableEquipmentOption {
  id: string;
  assetCode: string;
  name: string;
  locationName: string;
}

export interface BorrowRequestFormProps {
  availableEquipment: ReadonlyArray<AvailableEquipmentOption>;
  defaultEquipmentId?: string;
  onSuccess: () => void;
  onCancel?: () => void;
}

interface ApiEnvelope {
  data?: { id: string };
  error?: { message?: string };
}

const borrowFormSchema = z
  .object({
    equipmentId: z.string().trim().min(1, "Please select an equipment item."),
    dueDate: z.string().min(1, "Please select a return date and time."),
    purpose: z
      .string()
      .trim()
      .max(500, "Purpose must be at most 500 characters.")
      .optional(),
  })
  .superRefine((data, ctx) => {
    const parsed = new Date(data.dueDate);
    if (Number.isNaN(parsed.getTime())) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["dueDate"],
        message: "Please enter a valid date and time.",
      });
      return;
    }

    const nowMs = Date.now();
    if (parsed.getTime() <= nowMs) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["dueDate"],
        message: "Due date must be in the future.",
      });
      return;
    }

    if (parsed.getTime() > nowMs + MAX_BORROW_WINDOW_MS) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["dueDate"],
        message: "Due date cannot be more than 7 days from now.",
      });
    }
  });

type BorrowFormValues = z.infer<typeof borrowFormSchema>;

function formatDateTimeLocal(date: Date): string {
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

const SELECT_CLASS_NAME =
  "flex h-9 w-full rounded-[6px] border border-[#E1E6ED] bg-white px-3 py-1 text-sm text-[#172335] focus-visible:border-[#356AE6] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#356AE6]/25 disabled:cursor-not-allowed disabled:opacity-50";

const TEXTAREA_CLASS_NAME =
  "flex min-h-[76px] w-full rounded-[6px] border border-[#E1E6ED] bg-white px-3 py-2 text-sm text-[#172335] placeholder:text-[#64748B]/75 focus-visible:border-[#356AE6] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#356AE6]/25 disabled:cursor-not-allowed disabled:opacity-50";

export function BorrowRequestForm({
  availableEquipment,
  defaultEquipmentId,
  onSuccess,
  onCancel,
}: BorrowRequestFormProps) {
  const [serverError, setServerError] = useState<string | null>(null);

  const dateBounds = useMemo(() => {
    const now = Date.now();
    const min = new Date(now + 15 * 60 * 1000);
    const defaultDue = new Date(now + 3 * 24 * 60 * 60 * 1000);
    const max = new Date(now + MAX_BORROW_WINDOW_MS - 60 * 1000);
    return {
      min: formatDateTimeLocal(min),
      defaultDue: formatDateTimeLocal(defaultDue),
      max: formatDateTimeLocal(max),
    };
  }, []);

  const initialEquipmentId = useMemo(() => {
    if (
      defaultEquipmentId &&
      availableEquipment.some((item) => item.id === defaultEquipmentId)
    ) {
      return defaultEquipmentId;
    }
    return availableEquipment[0]?.id ?? "";
  }, [availableEquipment, defaultEquipmentId]);

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<BorrowFormValues>({
    resolver: zodResolver(borrowFormSchema),
    defaultValues: {
      equipmentId: initialEquipmentId,
      dueDate: dateBounds.defaultDue,
      purpose: "",
    },
  });

  async function onSubmit(values: BorrowFormValues): Promise<void> {
    setServerError(null);
    const dueIso = new Date(values.dueDate).toISOString();

    try {
      const response = await fetch("/api/borrowings", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          equipmentId: values.equipmentId,
          dueDate: dueIso,
          purpose: values.purpose?.trim() || undefined,
        }),
      });
      const body = (await response.json()) as ApiEnvelope;

      if (!response.ok) {
        setServerError(
          body.error?.message ?? "Could not submit borrow request."
        );
        return;
      }

      reset({
        equipmentId: initialEquipmentId,
        dueDate: dateBounds.defaultDue,
        purpose: "",
      });
      onSuccess();
    } catch {
      setServerError("Network error while submitting borrow request.");
    }
  }

  const noEquipmentAvailable = availableEquipment.length === 0;

  return (
    <form onSubmit={handleSubmit(onSubmit)} className="space-y-4" noValidate>
      {noEquipmentAvailable ? (
        <div
          role="alert"
          className="flex items-start gap-2 rounded-md border border-amber-300 bg-amber-50 px-3 py-2 text-sm text-amber-900"
        >
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
          <span>
            There are currently no available equipment items to borrow. Check
            the Equipment Inventory page for upcoming returns.
          </span>
        </div>
      ) : null}

      <div className="grid gap-4 sm:grid-cols-2">
        <div className="space-y-1.5">
          <label
            htmlFor="borrow-equipment"
            className="text-sm font-medium text-slate-900"
          >
            Equipment Item
          </label>
          <select
            id="borrow-equipment"
            disabled={isSubmitting || noEquipmentAvailable}
            aria-invalid={Boolean(errors.equipmentId)}
            className={SELECT_CLASS_NAME}
            {...register("equipmentId")}
          >
            {noEquipmentAvailable ? (
              <option value="">No available items</option>
            ) : null}
            {availableEquipment.map((item) => (
              <option key={item.id} value={item.id}>
                {item.assetCode} — {item.name} ({item.locationName})
              </option>
            ))}
          </select>
          {errors.equipmentId ? (
            <p role="alert" className="text-xs text-destructive">
              {errors.equipmentId.message}
            </p>
          ) : null}
        </div>

        <div className="space-y-1.5">
          <label
            htmlFor="borrow-due-date"
            className="text-sm font-medium text-slate-900"
          >
            Expected Return Date (max 7 days)
          </label>
          <Input
            id="borrow-due-date"
            type="datetime-local"
            min={dateBounds.min}
            max={dateBounds.max}
            disabled={isSubmitting || noEquipmentAvailable}
            aria-invalid={Boolean(errors.dueDate)}
            {...register("dueDate")}
          />
          {errors.dueDate ? (
            <p role="alert" className="text-xs text-destructive">
              {errors.dueDate.message}
            </p>
          ) : (
            <p className="text-xs text-slate-500">
              Maximum borrowing period is 7 days (BR-04).
            </p>
          )}
        </div>

        <div className="space-y-1.5 sm:col-span-2">
          <label
            htmlFor="borrow-purpose"
            className="text-sm font-medium text-slate-900"
          >
            Purpose / Course Lab (optional)
          </label>
          <textarea
            id="borrow-purpose"
            placeholder="e.g., EE304 Signal Analysis lab experiment"
            disabled={isSubmitting || noEquipmentAvailable}
            aria-invalid={Boolean(errors.purpose)}
            className={TEXTAREA_CLASS_NAME}
            {...register("purpose")}
          />
          {errors.purpose ? (
            <p role="alert" className="text-xs text-destructive">
              {errors.purpose.message}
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
        <Button type="submit" disabled={isSubmitting || noEquipmentAvailable}>
          {isSubmitting ? (
            <>
              <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
              <span>Submitting...</span>
            </>
          ) : (
            <span>Submit Borrow Request</span>
          )}
        </Button>
      </div>
    </form>
  );
}
