"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { zodResolver } from "@hookform/resolvers/zod";
import { useForm } from "react-hook-form";
import { AlertCircle, CheckCircle2, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  updateProfileSchema,
  type UpdateProfileInput,
} from "@/lib/validations/user.schema";

export interface ProfileFormProps {
  initialName: string;
}

interface ApiResultBody {
  data?: { name: string };
  error?: { message?: string };
}

export function ProfileForm({ initialName }: ProfileFormProps) {
  const router = useRouter();
  const [serverError, setServerError] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors, isSubmitting, isDirty },
  } = useForm<UpdateProfileInput>({
    resolver: zodResolver(updateProfileSchema),
    defaultValues: {
      name: initialName,
    },
  });

  async function onSubmit(values: UpdateProfileInput): Promise<void> {
    setServerError(null);
    setSuccessMessage(null);

    try {
      const response = await fetch("/api/users/me", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(values),
      });

      const body = (await response.json()) as ApiResultBody;

      if (!response.ok) {
        setServerError(
          body.error?.message ?? "Could not update your profile. Please try again."
        );
        return;
      }

      const updatedName = body.data?.name ?? values.name;
      reset({ name: updatedName });
      setSuccessMessage("Your profile name has been updated.");
      router.refresh();
    } catch {
      setServerError("Network error while saving your profile. Please try again.");
    }
  }

  return (
    <form onSubmit={handleSubmit(onSubmit)} className="space-y-4" noValidate>
      <div className="space-y-2">
        <label
          htmlFor="profile-name"
          className="text-sm font-medium text-[#172335]"
        >
          Display Name
        </label>
        <Input
          id="profile-name"
          type="text"
          autoComplete="name"
          aria-invalid={Boolean(errors.name)}
          aria-describedby={errors.name ? "profile-name-error" : undefined}
          disabled={isSubmitting}
          {...register("name")}
        />
        {errors.name ? (
          <p
            id="profile-name-error"
            role="alert"
            className="text-sm text-destructive"
          >
            {errors.name.message}
          </p>
        ) : (
          <p className="text-xs text-slate-500">
            Enter between 2 and 100 characters. This name is displayed on borrow
            requests and maintenance logs.
          </p>
        )}
      </div>

      {serverError ? (
        <div
          role="alert"
          className="flex items-start gap-2 rounded-[6px] border border-[#C44747]/30 bg-[#C44747]/10 px-3 py-2 text-sm text-[#C44747]"
        >
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
          <span>{serverError}</span>
        </div>
      ) : null}

      {successMessage ? (
        <div
          role="status"
          className="flex items-start gap-2 rounded-[6px] border border-[#16835D]/30 bg-[#16835D]/10 px-3 py-2 text-sm text-[#16835D]"
        >
          <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
          <span>{successMessage}</span>
        </div>
      ) : null}

      <div className="flex items-center gap-3">
        <Button type="submit" disabled={isSubmitting || !isDirty}>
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
