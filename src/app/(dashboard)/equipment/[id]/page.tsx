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
    equipment = await getEquipmentById(id);
    [qrResult, categories, locations] = await Promise.all([
      generateEquipmentQr(equipment.id, undefined, { format: "png" }),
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

      <section className="space-y-2 border-b border-[#E1E6ED] pb-4 print:hidden">
        <p className="font-mono text-[11px] font-medium uppercase tracking-wider text-[#64748B]">
          Asset Details
        </p>
        <div className="flex flex-wrap items-center gap-2.5">
          <h1 className="text-xl font-semibold tracking-tight text-[#172335]">
            {equipment.name}
          </h1>
          <span className="rounded-[4px] bg-[#16263B] px-2 py-0.5 font-mono text-[11px] font-medium text-white">
            {equipment.assetCode}
          </span>
          <EquipmentStatusBadge status={equipment.status} />
          {equipment.isArchived ? (
            <Badge
              variant="secondary"
              className="inline-flex items-center gap-1 rounded-[4px]"
            >
              <Archive className="h-3 w-3" aria-hidden="true" />
              <span>Archived</span>
            </Badge>
          ) : null}
        </div>
        <p className="text-xs text-[#64748B]">
          {equipment.category.name} • {equipment.location.name}
          {locationMeta ? ` (${locationMeta})` : ""}
        </p>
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
              <div className="rounded-[6px] border border-[#E1E6ED] bg-[#F8FAFC] p-3">
                <dt className="flex items-center gap-1.5 font-mono text-[10px] font-medium uppercase tracking-wider text-[#64748B]">
                  <Tag className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Asset ID</span>
                </dt>
                <dd className="mt-1 font-mono text-sm font-semibold text-[#172335]">
                  {equipment.assetCode}
                </dd>
              </div>

              <div className="rounded-[6px] border border-[#E1E6ED] bg-[#F8FAFC] p-3">
                <dt className="flex items-center gap-1.5 font-mono text-[10px] font-medium uppercase tracking-wider text-[#64748B]">
                  <Hash className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Serial Number</span>
                </dt>
                <dd className="mt-1 font-mono text-sm font-medium text-[#172335]">
                  {equipment.serialNumber ?? "Not recorded"}
                </dd>
              </div>

              <div className="rounded-[6px] border border-[#E1E6ED] bg-[#F8FAFC] p-3">
                <dt className="flex items-center gap-1.5 font-mono text-[10px] font-medium uppercase tracking-wider text-[#64748B]">
                  <FolderTree className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Equipment Condition / Status</span>
                </dt>
                <dd className="mt-1.5">
                  <EquipmentStatusBadge status={equipment.status} />
                </dd>
              </div>

              <div className="rounded-[6px] border border-[#E1E6ED] bg-[#F8FAFC] p-3">
                <dt className="flex items-center gap-1.5 font-mono text-[10px] font-medium uppercase tracking-wider text-[#64748B]">
                  <MapPin className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Laboratory Location</span>
                </dt>
                <dd className="mt-1 font-mono text-sm font-medium text-[#172335]">
                  {equipment.location.name}
                </dd>
                {locationMeta ? (
                  <p className="mt-0.5 text-xs text-[#64748B]">
                    {locationMeta}
                  </p>
                ) : null}
              </div>

              <div className="rounded-[6px] border border-[#E1E6ED] bg-[#F8FAFC] p-3">
                <dt className="flex items-center gap-1.5 font-mono text-[10px] font-medium uppercase tracking-wider text-[#64748B]">
                  <Calendar className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Added On</span>
                </dt>
                <dd className="mt-1 font-mono text-sm font-medium text-[#172335]">
                  {equipment.createdAt.toLocaleDateString("en-US", {
                    year: "numeric",
                    month: "short",
                    day: "numeric",
                  })}
                </dd>
              </div>

              <div className="rounded-[6px] border border-[#E1E6ED] bg-[#F8FAFC] p-3">
                <dt className="flex items-center gap-1.5 font-mono text-[10px] font-medium uppercase tracking-wider text-[#64748B]">
                  <Calendar className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Last Updated</span>
                </dt>
                <dd className="mt-1 font-mono text-sm font-medium text-[#172335]">
                  {equipment.updatedAt.toLocaleDateString("en-US", {
                    year: "numeric",
                    month: "short",
                    day: "numeric",
                  })}
                </dd>
              </div>
            </dl>

            <div className="space-y-1.5">
              <h2 className="font-mono text-[11px] font-medium uppercase tracking-wider text-[#64748B]">
                Description &amp; Condition Notes
              </h2>
              <p className="whitespace-pre-wrap rounded-[6px] border border-[#E1E6ED] bg-[#F8FAFC] p-3 text-sm text-[#172335]">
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
