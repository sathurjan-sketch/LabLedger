"use client";

import { useState, useTransition } from "react";
import dynamic from "next/dynamic";
import Link from "next/link";
import { useRouter } from "next/navigation";
import type { Role } from "@prisma/client";
import {
  AlertCircle,
  AlertTriangle,
  Archive,
  ArchiveRestore,
  ArrowLeftRight,
  CheckCircle2,
  Loader2,
  Pencil,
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
        aria-label="Loading edit form"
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
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";

export interface EquipmentDetailActionsProps {
  equipment: EquipmentItemDto;
  userRole: Role;
  categories: ReadonlyArray<TaxonomySelectOption>;
  locations: ReadonlyArray<TaxonomySelectOption>;
}

interface ArchiveApiResponse {
  data?: EquipmentItemDto;
  error?: { message?: string };
}

export function EquipmentDetailActions({
  equipment,
  userRole,
  categories,
  locations,
}: EquipmentDetailActionsProps) {
  const router = useRouter();
  const canEdit = userRole === "LAB_ASSISTANT" || userRole === "ADMIN";
  const canArchive = userRole === "ADMIN";
  const canRequestBorrow =
    equipment.status === "AVAILABLE" && !equipment.isArchived;
  const archiveBlockedByBorrow =
    !equipment.isArchived && equipment.status === "BORROWED";

  const [showEditForm, setShowEditForm] = useState(false);
  const [confirmingArchive, setConfirmingArchive] = useState(false);
  const [isArchiving, setIsArchiving] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [, startTransition] = useTransition();

  async function handleArchiveToggle(): Promise<void> {
    if (archiveBlockedByBorrow) {
      return;
    }

    setErrorMessage(null);
    setStatusMessage(null);
    setIsArchiving(true);

    try {
      const targetArchived = !equipment.isArchived;
      const response = await fetch(`/api/equipment/${equipment.id}/archive`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ isArchived: targetArchived }),
      });
      const body = (await response.json()) as ArchiveApiResponse;

      if (!response.ok || !body.data) {
        setErrorMessage(
          body.error?.message ?? "Could not update archive status."
        );
        return;
      }

      setConfirmingArchive(false);
      setStatusMessage(
        targetArchived
          ? "Equipment has been archived."
          : "Equipment has been restored to active inventory."
      );
      router.refresh();
    } catch {
      setErrorMessage("Network error while updating archive status.");
    } finally {
      setIsArchiving(false);
    }
  }

  return (
    <div className="space-y-4 print:hidden">
      <div className="flex flex-wrap items-center gap-2">
        {canRequestBorrow ? (
          <Button asChild>
            <Link href={`/borrowings?equipmentId=${equipment.id}`} prefetch={false}>
              <ArrowLeftRight className="h-4 w-4" aria-hidden="true" />
              <span>Request Borrow</span>
            </Link>
          </Button>
        ) : null}

        {!equipment.isArchived ? (
          <Button variant="outline" asChild>
            <Link href={`/maintenance?equipmentId=${equipment.id}`} prefetch={false}>
              <AlertTriangle className="h-4 w-4" aria-hidden="true" />
              <span>Report Damage</span>
            </Link>
          </Button>
        ) : null}

        {canEdit ? (
          <Button
            type="button"
            variant="outline"
            onClick={() => {
              startTransition(() => {
                setShowEditForm((prev) => !prev);
                setConfirmingArchive(false);
                setErrorMessage(null);
                setStatusMessage(null);
              });
            }}
          >
            {showEditForm ? (
              <>
                <X className="h-4 w-4" aria-hidden="true" />
                <span>Close Edit</span>
              </>
            ) : (
              <>
                <Pencil className="h-4 w-4" aria-hidden="true" />
                <span>Edit Equipment</span>
              </>
            )}
          </Button>
        ) : null}

        {canArchive ? (
          confirmingArchive ? (
            <div className="flex flex-wrap items-center gap-2 rounded-[6px] border border-[#E1E6ED] bg-white px-3 py-1.5">
              <span className="text-xs font-medium text-[#172335]">
                {equipment.isArchived
                  ? "Restore this item to active lists?"
                  : "Archive this equipment item?"}
              </span>
              <Button
                type="button"
                size="sm"
                variant={equipment.isArchived ? "default" : "destructive"}
                disabled={isArchiving}
                onClick={() => void handleArchiveToggle()}
              >
                {isArchiving ? (
                  <Loader2
                    className="h-3.5 w-3.5 animate-spin"
                    aria-hidden="true"
                  />
                ) : null}
                <span>
                  {equipment.isArchived ? "Confirm Restore" : "Confirm Archive"}
                </span>
              </Button>
              <Button
                type="button"
                size="sm"
                variant="outline"
                disabled={isArchiving}
                onClick={() => setConfirmingArchive(false)}
              >
                Cancel
              </Button>
            </div>
          ) : (
            <Button
              type="button"
              variant={equipment.isArchived ? "outline" : "destructive"}
              disabled={archiveBlockedByBorrow}
              title={
                archiveBlockedByBorrow
                  ? "Cannot archive equipment that is currently borrowed."
                  : undefined
              }
              onClick={() => {
                setConfirmingArchive(true);
                setShowEditForm(false);
                setErrorMessage(null);
                setStatusMessage(null);
              }}
            >
              {equipment.isArchived ? (
                <>
                  <ArchiveRestore className="h-4 w-4" aria-hidden="true" />
                  <span>Restore Equipment</span>
                </>
              ) : (
                <>
                  <Archive className="h-4 w-4" aria-hidden="true" />
                  <span>Archive Equipment</span>
                </>
              )}
            </Button>
          )
        ) : null}
      </div>

      {canArchive && archiveBlockedByBorrow ? (
        <p className="text-xs text-slate-600">
          Archiving is disabled while this item has status{" "}
          <strong>Borrowed</strong> (complete the return first).
        </p>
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

      {canEdit && showEditForm ? (
        <Card className="bg-white">
          <CardHeader>
            <CardTitle className="text-lg">Edit Equipment Details</CardTitle>
            <CardDescription>
              All changes are saved with an immutable audit log entry.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <EquipmentForm
              mode="edit"
              equipment={equipment}
              categories={categories}
              locations={locations}
              onCancel={() => setShowEditForm(false)}
              onSuccess={(updated) => {
                setShowEditForm(false);
                setStatusMessage(
                  `Updated ${updated.assetCode} — ${updated.name}.`
                );
                router.refresh();
              }}
            />
          </CardContent>
        </Card>
      ) : null}
    </div>
  );
}
