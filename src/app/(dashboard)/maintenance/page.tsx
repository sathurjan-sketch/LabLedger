import { redirect } from "next/navigation";
import type { MaintenanceEquipmentOption } from "@/components/features/maintenance/DamageReportForm";
import {
  MaintenanceManager,
  type SerializedDamageReportList,
} from "@/components/features/maintenance/MaintenanceManager";
import { requireUser } from "@/lib/auth";
import { UnauthorizedError } from "@/lib/errors";
import { listEquipment } from "@/server/services/equipment.service";
import { listDamageReports } from "@/server/services/maintenance.service";

export const dynamic = "force-dynamic";

interface MaintenancePageProps {
  searchParams: Promise<{ equipmentId?: string }>;
}

export default async function MaintenancePage({
  searchParams,
}: MaintenancePageProps) {
  let user;
  try {
    user = await requireUser();
  } catch (error: unknown) {
    if (error instanceof UnauthorizedError) {
      redirect("/sign-in");
    }
    throw error;
  }

  const resolvedSearchParams = await searchParams;
  const defaultEquipmentId =
    resolvedSearchParams.equipmentId?.trim() || undefined;

  const [reportsResult, equipmentResult] = await Promise.all([
    listDamageReports(
      { id: user.id, role: user.role },
      { page: 1, pageSize: 20 }
    ),
    listEquipment({
      includeArchived: false,
      page: 1,
      pageSize: 100,
    }),
  ]);

  const initialData: SerializedDamageReportList = {
    total: reportsResult.total,
    page: reportsResult.page,
    pageSize: reportsResult.pageSize,
    items: reportsResult.items.map((item) => ({
      id: item.id,
      equipmentId: item.equipmentId,
      reportedById: item.reportedById,
      verifiedById: item.verifiedById,
      description: item.description,
      status: item.status,
      repairNotes: item.repairNotes,
      resolvedAt: item.resolvedAt ? item.resolvedAt.toISOString() : null,
      createdAt: item.createdAt.toISOString(),
      equipment: {
        id: item.equipment.id,
        assetCode: item.equipment.assetCode,
        name: item.equipment.name,
        status: item.equipment.status,
        categoryName: item.equipment.category.name,
        locationName: item.equipment.location.name,
      },
      reportedBy: {
        id: item.reportedBy.id,
        name: item.reportedBy.name,
        email: item.reportedBy.email,
      },
      verifiedBy: item.verifiedBy
        ? {
            id: item.verifiedBy.id,
            name: item.verifiedBy.name,
            email: item.verifiedBy.email,
          }
        : null,
    })),
  };

  const equipmentList: MaintenanceEquipmentOption[] = equipmentResult.items.map(
    (item) => ({
      id: item.id,
      assetCode: item.assetCode,
      name: item.name,
      locationName: item.location.name,
      status: item.status,
    })
  );

  return (
    <div className="mx-auto max-w-[1440px]">
      <MaintenanceManager
        initialData={initialData}
        equipmentList={equipmentList}
        userRole={user.role}
        defaultEquipmentId={defaultEquipmentId}
      />
    </div>
  );
}
