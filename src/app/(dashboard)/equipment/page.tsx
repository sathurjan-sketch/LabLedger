import { redirect } from "next/navigation";
import {
  EquipmentCatalog,
  type SerializedEquipmentList,
} from "@/components/features/equipment/EquipmentCatalog";
import type { TaxonomySelectOption } from "@/components/features/equipment/EquipmentForm";
import { requireUser } from "@/lib/auth";
import { UnauthorizedError } from "@/lib/errors";
import { listEquipment } from "@/server/services/equipment.service";
import {
  listCategories,
  listLocations,
} from "@/server/services/taxonomy.service";

export const dynamic = "force-dynamic";

interface EquipmentPageProps {
  searchParams: Promise<{ search?: string; create?: string }>;
}

export default async function EquipmentPage({
  searchParams,
}: EquipmentPageProps) {
  let user;
  try {
    user = await requireUser();
  } catch (error: unknown) {
    if (error instanceof UnauthorizedError) {
      redirect("/sign-in");
    }
    throw error;
  }

  const resolvedParams = await searchParams;
  const initialSearch = resolvedParams.search?.trim() || "";
  const initialOpenCreate = resolvedParams.create === "1";

  const [equipmentResult, categories, locations] = await Promise.all([
    listEquipment({
      search: initialSearch || undefined,
      page: 1,
      pageSize: 20,
      includeArchived: false,
    }),
    listCategories(),
    listLocations(),
  ]);

  const initialData: SerializedEquipmentList = {
    total: equipmentResult.total,
    page: equipmentResult.page,
    pageSize: equipmentResult.pageSize,
    items: equipmentResult.items.map((item) => ({
      id: item.id,
      assetCode: item.assetCode,
      name: item.name,
      serialNumber: item.serialNumber,
      description: item.description,
      status: item.status,
      isArchived: item.isArchived,
      categoryId: item.categoryId,
      locationId: item.locationId,
      createdAt: item.createdAt.toISOString(),
      updatedAt: item.updatedAt.toISOString(),
      category: {
        id: item.category.id,
        name: item.category.name,
        description: item.category.description,
      },
      location: {
        id: item.location.id,
        name: item.location.name,
        building: item.location.building,
        room: item.location.room,
      },
    })),
  };

  const categoryOptions: TaxonomySelectOption[] = categories.map((c) => ({
    id: c.id,
    name: c.name,
  }));

  const locationOptions: TaxonomySelectOption[] = locations.map((l) => ({
    id: l.id,
    name: l.name,
  }));

  return (
    <div className="mx-auto max-w-[1400px]">
      <EquipmentCatalog
        key={initialSearch}
        initialData={initialData}
        categories={categoryOptions}
        locations={locationOptions}
        userRole={user.role}
        initialSearch={initialSearch}
        initialOpenCreate={initialOpenCreate}
      />
    </div>
  );
}
