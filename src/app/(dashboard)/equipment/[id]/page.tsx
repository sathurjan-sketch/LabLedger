import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import {
  Archive,
  ArrowLeft,
  Calendar,
  FolderTree,
  Hash,
  MapPin,
  Tag,
} from "lucide-react";
import { EquipmentDetailActions } from "@/components/features/equipment/EquipmentDetailActions";
import type {
  EquipmentItemDto,
  TaxonomySelectOption,
} from "@/components/features/equipment/EquipmentForm";
import { EquipmentQrCard } from "@/components/features/equipment/EquipmentQrCard";
import { EquipmentStatusBadge } from "@/components/features/equipment/EquipmentStatusBadge";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { hasRequiredRole, requireUser } from "@/lib/auth";
import { NotFoundError, UnauthorizedError } from "@/lib/errors";
import { generateEquipmentQr } from "@/lib/qr";
import { getEquipmentById } from "@/server/services/equipment.service";
import {
  listCategories,
  listLocations,
} from "@/server/services/taxonomy.service";

export const dynamic = "force-dynamic";

interface EquipmentDetailPageProps {
  params: Promise<{ id: string }>;
}

export default async function EquipmentDetailPage({
  params,
}: EquipmentDetailPageProps) {
  let user;
  try {
    user = await requireUser();
  } catch (error: unknown) {
    if (error instanceof UnauthorizedError) {
      redirect("/sign-in");
    }
    throw error;
  }

  const { id } = await params;
  const canManageEquipment = hasRequiredRole(user.role, "LAB_ASSISTANT");

  let equipment;
  let qrResult;
  let categories;
  let locations;
  try {
    [equipment, qrResult, categories, locations] = await Promise.all([
      getEquipmentById(id),
      generateEquipmentQr(id),
      canManageEquipment ? listCategories() : Promise.resolve([]),
      canManageEquipment ? listLocations() : Promise.resolve([]),
    ]);
  } catch (error: unknown) {
    if (error instanceof NotFoundError) {
      notFound();
    }
    throw error;
  }

  const serializedEquipment: EquipmentItemDto = {
    id: equipment.id,
    assetCode: equipment.assetCode,
    name: equipment.name,
    serialNumber: equipment.serialNumber,
    description: equipment.description,
    status: equipment.status,
    isArchived: equipment.isArchived,
    categoryId: equipment.categoryId,
    locationId: equipment.locationId,
    createdAt: equipment.createdAt.toISOString(),
    updatedAt: equipment.updatedAt.toISOString(),
    category: {
      id: equipment.category.id,
      name: equipment.category.name,
      description: equipment.category.description,
    },
    location: {
      id: equipment.location.id,
      name: equipment.location.name,
      building: equipment.location.building,
      room: equipment.location.room,
    },
  };

  const categoryOptions: TaxonomySelectOption[] = categories.map((c) => ({
    id: c.id,
    name: c.name,
  }));

  const locationOptions: TaxonomySelectOption[] = locations.map((l) => ({
    id: l.id,
    name: l.name,
  }));

  const locationMeta = [
    equipment.location.building
      ? `Building: ${equipment.location.building}`
      : null,
    equipment.location.room ? `Room: ${equipment.location.room}` : null,
  ]
    .filter(Boolean)
    .join(" · ");

  return (
    <div className="mx-auto max-w-6xl space-y-6">
      <div className="print:hidden">
        <Button variant="ghost" size="sm" asChild className="-ml-2">
          <Link href="/equipment">
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            <span>Back to Equipment Inventory</span>
          </Link>
        </Button>
      </div>

      <section className="space-y-3 print:hidden">
        <div className="flex flex-wrap items-center gap-2">
          <span className="rounded-md bg-slate-900 px-2.5 py-1 font-mono text-xs font-semibold text-white">
            {equipment.assetCode}
          </span>
          <EquipmentStatusBadge status={equipment.status} />
          {equipment.isArchived ? (
            <Badge
              variant="secondary"
              className="inline-flex items-center gap-1"
            >
              <Archive className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Archived</span>
            </Badge>
          ) : null}
        </div>
        <h1 className="text-xl font-semibold tracking-tight text-slate-900">
          {equipment.name}
        </h1>
      </section>

      <EquipmentDetailActions
        equipment={serializedEquipment}
        userRole={user.role}
        categories={categoryOptions}
        locations={locationOptions}
      />

      <div className="grid gap-6 lg:grid-cols-3">
        <Card className="bg-white lg:col-span-2 print:hidden">
          <CardHeader>
            <CardTitle className="text-lg">Asset Specifications</CardTitle>
            <CardDescription>
              Individual laboratory asset tracking details and current location.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-6">
            <dl className="grid gap-3 sm:grid-cols-2">
              <div className="rounded-md border border-slate-200 bg-slate-50 p-3">
                <dt className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                  <Tag className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Asset ID</span>
                </dt>
                <dd className="mt-1 font-mono text-sm font-semibold text-slate-900">
                  {equipment.assetCode}
                </dd>
              </div>

              <div className="rounded-md border border-slate-200 bg-slate-50 p-3">
                <dt className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                  <Hash className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Serial Number</span>
                </dt>
                <dd className="mt-1 font-mono text-sm font-medium text-slate-900">
                  {equipment.serialNumber ?? "Not recorded"}
                </dd>
              </div>

              <div className="rounded-md border border-slate-200 bg-slate-50 p-3">
                <dt className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                  <FolderTree className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Category</span>
                </dt>
                <dd className="mt-1 text-sm font-medium text-slate-900">
                  {equipment.category.name}
                </dd>
              </div>

              <div className="rounded-md border border-slate-200 bg-slate-50 p-3">
                <dt className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                  <MapPin className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Laboratory Location</span>
                </dt>
                <dd className="mt-1 text-sm font-medium text-slate-900">
                  {equipment.location.name}
                </dd>
                {locationMeta ? (
                  <p className="mt-0.5 text-xs text-slate-500">
                    {locationMeta}
                  </p>
                ) : null}
              </div>

              <div className="rounded-md border border-slate-200 bg-slate-50 p-3">
                <dt className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                  <Calendar className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Added On</span>
                </dt>
                <dd className="mt-1 font-mono text-sm font-medium text-slate-900">
                  {equipment.createdAt.toLocaleDateString("en-US", {
                    year: "numeric",
                    month: "short",
                    day: "numeric",
                  })}
                </dd>
              </div>

              <div className="rounded-md border border-slate-200 bg-slate-50 p-3">
                <dt className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                  <Calendar className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Last Updated</span>
                </dt>
                <dd className="mt-1 font-mono text-sm font-medium text-slate-900">
                  {equipment.updatedAt.toLocaleDateString("en-US", {
                    year: "numeric",
                    month: "short",
                    day: "numeric",
                  })}
                </dd>
              </div>
            </dl>

            <div className="space-y-1.5">
              <h2 className="text-sm font-semibold text-slate-900">
                Description &amp; Condition Notes
              </h2>
              <p className="whitespace-pre-wrap rounded-md border bg-slate-50/50 p-3 text-sm text-slate-700">
                {equipment.description ??
                  "No description or condition notes recorded for this item."}
              </p>
            </div>
          </CardContent>
        </Card>

        <div>
          <EquipmentQrCard
            equipmentId={equipment.id}
            assetCode={equipment.assetCode}
            name={equipment.name}
            locationName={equipment.location.name}
            url={qrResult.url}
            qrDataUrl={qrResult.qrDataUrl}
            canPrintLabel={canManageEquipment}
          />
        </div>
      </div>
    </div>
  );
}
