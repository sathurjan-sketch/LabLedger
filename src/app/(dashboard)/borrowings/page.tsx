import { redirect } from "next/navigation";
import {
  BorrowingManager,
  type SerializedBorrowList,
} from "@/components/features/borrowings/BorrowingManager";
import type { AvailableEquipmentOption } from "@/components/features/borrowings/BorrowRequestForm";
import { requireUser } from "@/lib/auth";
import { UnauthorizedError } from "@/lib/errors";
import { listBorrowRequests } from "@/server/services/borrowing.service";
import { listEquipment } from "@/server/services/equipment.service";

export const dynamic = "force-dynamic";

interface BorrowingsPageProps {
  searchParams: Promise<{ equipmentId?: string }>;
}

export default async function BorrowingsPage({
  searchParams,
}: BorrowingsPageProps) {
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
  const defaultEquipmentId = resolvedSearchParams.equipmentId?.trim() || undefined;

  const [borrowResult, availableEquipmentResult] = await Promise.all([
    listBorrowRequests(
      { id: user.id, role: user.role },
      { page: 1, pageSize: 20 }
    ),
    listEquipment({
      status: "AVAILABLE",
      includeArchived: false,
      page: 1,
      pageSize: 100,
    }),
  ]);

  const initialData: SerializedBorrowList = {
    total: borrowResult.total,
    page: borrowResult.page,
    pageSize: borrowResult.pageSize,
    items: borrowResult.items.map((item) => ({
      id: item.id,
      equipmentId: item.equipmentId,
      studentId: item.studentId,
      status: item.status,
      purpose: item.purpose,
      dueDate: item.dueDate.toISOString(),
      issuedAt: item.issuedAt ? item.issuedAt.toISOString() : null,
      returnedAt: item.returnedAt ? item.returnedAt.toISOString() : null,
      returnCondition: item.returnCondition,
      returnNotes: item.returnNotes,
      rejectionReason: item.rejectionReason,
      createdAt: item.createdAt.toISOString(),
      equipment: {
        id: item.equipment.id,
        assetCode: item.equipment.assetCode,
        name: item.equipment.name,
        categoryName: item.equipment.category.name,
        locationName: item.equipment.location.name,
      },
      student: {
        id: item.student.id,
        name: item.student.name,
        email: item.student.email,
      },
    })),
  };

  const availableEquipment: AvailableEquipmentOption[] =
    availableEquipmentResult.items.map((item) => ({
      id: item.id,
      assetCode: item.assetCode,
      name: item.name,
      locationName: item.location.name,
    }));

  return (
    <div className="mx-auto max-w-[1440px]">
      <BorrowingManager
        initialData={initialData}
        availableEquipment={availableEquipment}
        currentUserId={user.id}
        userRole={user.role}
        defaultEquipmentId={defaultEquipmentId}
      />
    </div>
  );
}
