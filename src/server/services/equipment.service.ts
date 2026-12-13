import type {
  Category,
  Equipment,
  EquipmentStatus,
  Location,
  Prisma,
} from "@prisma/client";
import { db } from "@/lib/db";
import {
  CORE_DEMO_ASSET_PROTECTED_MESSAGE,
  isCoreSeededAssetCode,
  isDemoAccountEmail,
} from "@/lib/demo-guards";
import { ConflictError, ForbiddenError, NotFoundError } from "@/lib/errors";
import type {
  ArchiveEquipmentInput,
  CreateEquipmentInput,
  EquipmentFilterInput,
  UpdateEquipmentInput,
} from "@/lib/validations/equipment.schema";
import {
  recordAuditLog,
  type AuditDbClient,
} from "@/server/services/audit.service";

export type EquipmentCategorySummary = Pick<
  Category,
  "id" | "name" | "description"
>;

export type EquipmentLocationSummary = Pick<
  Location,
  "id" | "name" | "building" | "room"
>;

export type EquipmentWithRelations = Equipment & {
  category: EquipmentCategorySummary;
  location: EquipmentLocationSummary;
};

const EQUIPMENT_RELATION_INCLUDE = {
  category: {
    select: {
      id: true,
      name: true,
      description: true,
    },
  },
  location: {
    select: {
      id: true,
      name: true,
      building: true,
      room: true,
    },
  },
} as const;

export interface ListEquipmentResult {
  items: EquipmentWithRelations[];
  total: number;
  page: number;
  pageSize: number;
}

export interface EquipmentOptionItem {
  id: string;
  assetCode: string;
  name: string;
  status: EquipmentStatus;
  locationName: string;
}

export type EquipmentTransactionClient = Pick<
  Prisma.TransactionClient,
  "equipment" | "category" | "location"
> &
  Partial<Pick<Prisma.TransactionClient, "borrowRequest" | "damageReport">> &
  AuditDbClient;

export interface EquipmentDbClient {
  equipment: Pick<
    Prisma.TransactionClient["equipment"],
    "findMany" | "count" | "findUnique"
  >;
  $transaction: <T>(
    callback: (tx: EquipmentTransactionClient) => Promise<T>
  ) => Promise<T>;
}

export interface EquipmentServiceOptions {
  client?: EquipmentDbClient;
  actorEmail?: string;
  countBorrowRequestsByEquipment?: (
    tx: EquipmentTransactionClient,
    equipmentId: string
  ) => Promise<number>;
  countDamageReportsByEquipment?: (
    tx: EquipmentTransactionClient,
    equipmentId: string
  ) => Promise<number>;
}

const defaultCountBorrowRequests = async (
  tx: EquipmentTransactionClient,
  equipmentId: string
): Promise<number> => {
  if (!tx.borrowRequest) {
    return 0;
  }
  return tx.borrowRequest.count({ where: { equipmentId } });
};

const defaultCountDamageReports = async (
  tx: EquipmentTransactionClient,
  equipmentId: string
): Promise<number> => {
  if (!tx.damageReport) {
    return 0;
  }
  return tx.damageReport.count({ where: { equipmentId } });
};

function getPrismaErrorCode(error: unknown): string | null {
  if (typeof error !== "object" || error === null) {
    return null;
  }
  const candidate = error as Record<string, unknown>;
  return typeof candidate.code === "string" ? candidate.code : null;
}

export async function listEquipment(
  filters: EquipmentFilterInput,
  options: Pick<EquipmentServiceOptions, "client"> = {}
): Promise<ListEquipmentResult> {
  const client: EquipmentDbClient = options.client ?? db;
  const page = filters.page ?? 1;
  const pageSize = filters.pageSize ?? 20;

  const where: Prisma.EquipmentWhereInput = {};

  if (!filters.includeArchived) {
    where.isArchived = false;
  }

  const trimmedSearch = filters.search?.trim();
  if (trimmedSearch) {
    where.OR = [
      { assetCode: { contains: trimmedSearch, mode: "insensitive" } },
      { name: { contains: trimmedSearch, mode: "insensitive" } },
      { serialNumber: { contains: trimmedSearch, mode: "insensitive" } },
    ];
  }

  if (filters.status !== undefined) {
    where.status = filters.status;
  }

  if (filters.categoryId !== undefined) {
    where.categoryId = filters.categoryId;
  }

  if (filters.locationId !== undefined) {
    where.locationId = filters.locationId;
  }

  const [items, total] = await Promise.all([
    client.equipment.findMany({
      where,
      include: EQUIPMENT_RELATION_INCLUDE,
      orderBy: { createdAt: "desc" },
      skip: (page - 1) * pageSize,
      take: pageSize,
    }),
    client.equipment.count({ where }),
  ]);

  return {
    items,
    total,
    page,
    pageSize,
  };
}

export async function listEquipmentOptions(
  filters: { status?: EquipmentStatus; limit?: number } = {},
  options: Pick<EquipmentServiceOptions, "client"> = {}
): Promise<EquipmentOptionItem[]> {
  const client: EquipmentDbClient = options.client ?? db;
  const rows = await client.equipment.findMany({
    where: {
      isArchived: false,
      ...(filters.status !== undefined ? { status: filters.status } : {}),
    },
    select: {
      id: true,
      assetCode: true,
      name: true,
      status: true,
      location: {
        select: {
          name: true,
        },
      },
    },
    orderBy: { assetCode: "asc" },
    take: filters.limit ?? 100,
  });

  return rows.map((row) => ({
    id: row.id,
    assetCode: row.assetCode,
    name: row.name,
    status: row.status,
    locationName: row.location.name,
  }));
}

export async function getEquipmentById(
  id: string,
  options: Pick<EquipmentServiceOptions, "client"> = {}
): Promise<EquipmentWithRelations> {
  const client: EquipmentDbClient = options.client ?? db;
  const equipment = await client.equipment.findUnique({
    where: { id },
    include: { category: true, location: true },
  });

  if (!equipment) {
    throw new NotFoundError("Equipment not found.");
  }

  return equipment;
}

export async function createEquipment(
  actorId: string,
  input: CreateEquipmentInput,
  options: Pick<EquipmentServiceOptions, "client"> = {}
): Promise<EquipmentWithRelations> {
  const client: EquipmentDbClient = options.client ?? db;
  const normalizedAssetCode = input.assetCode.trim().toUpperCase();
  const trimmedName = input.name.trim();
  const normalizedSerial = input.serialNumber?.trim() || null;
  const normalizedDescription = input.description?.trim() || null;

  try {
    return await client.$transaction(async (tx) => {
      const [category, location, duplicate] = await Promise.all([
        tx.category.findUnique({ where: { id: input.categoryId } }),
        tx.location.findUnique({ where: { id: input.locationId } }),
        tx.equipment.findFirst({
          where: {
            assetCode: { equals: normalizedAssetCode, mode: "insensitive" },
          },
        }),
      ]);

      if (!category) {
        throw new NotFoundError("Category not found.");
      }
      if (!location) {
        throw new NotFoundError("Location not found.");
      }
      if (duplicate) {
        throw new ConflictError(
          "An equipment item with this asset code already exists."
        );
      }

      const created = await tx.equipment.create({
        data: {
          assetCode: normalizedAssetCode,
          name: trimmedName,
          serialNumber: normalizedSerial,
          description: normalizedDescription,
          status: "AVAILABLE",
          isArchived: false,
          categoryId: input.categoryId,
          locationId: input.locationId,
        },
        include: { category: true, location: true },
      });

      await recordAuditLog(tx, {
        actorId,
        action: "CREATE_EQUIPMENT",
        entityType: "Equipment",
        entityId: created.id,
        metadata: {
          assetCode: created.assetCode,
          name: created.name,
          categoryId: created.categoryId,
          locationId: created.locationId,
        },
      });

      return created;
    });
  } catch (error: unknown) {
    if (getPrismaErrorCode(error) === "P2002") {
      throw new ConflictError(
        "An equipment item with this asset code already exists."
      );
    }
    throw error;
  }
}

export async function updateEquipment(
  actorId: string,
  id: string,
  input: UpdateEquipmentInput,
  options: Pick<EquipmentServiceOptions, "client"> = {}
): Promise<EquipmentWithRelations> {
  const client: EquipmentDbClient = options.client ?? db;
  const normalizedAssetCode =
    input.assetCode !== undefined
      ? input.assetCode.trim().toUpperCase()
      : undefined;

  try {
    return await client.$transaction(async (tx) => {
      const existing = await tx.equipment.findUnique({ where: { id } });
      if (!existing) {
        throw new NotFoundError("Equipment not found.");
      }

      if (input.status !== undefined && existing.status === "BORROWED") {
        throw new ConflictError(
          "Cannot manually change status while equipment is borrowed."
        );
      }

      if (input.categoryId !== undefined) {
        const category = await tx.category.findUnique({
          where: { id: input.categoryId },
        });
        if (!category) {
          throw new NotFoundError("Category not found.");
        }
      }

      if (input.locationId !== undefined) {
        const location = await tx.location.findUnique({
          where: { id: input.locationId },
        });
        if (!location) {
          throw new NotFoundError("Location not found.");
        }
      }

      if (normalizedAssetCode !== undefined) {
        const duplicate = await tx.equipment.findFirst({
          where: {
            assetCode: { equals: normalizedAssetCode, mode: "insensitive" },
            NOT: { id },
          },
        });
        if (duplicate) {
          throw new ConflictError(
            "An equipment item with this asset code already exists."
          );
        }
      }

      const data: Prisma.EquipmentUncheckedUpdateInput = {
        ...(normalizedAssetCode !== undefined
          ? { assetCode: normalizedAssetCode }
          : {}),
        ...(input.name !== undefined ? { name: input.name.trim() } : {}),
        ...(input.serialNumber !== undefined
          ? { serialNumber: input.serialNumber }
          : {}),
        ...(input.description !== undefined
          ? { description: input.description }
          : {}),
        ...(input.status !== undefined ? { status: input.status } : {}),
        ...(input.categoryId !== undefined
          ? { categoryId: input.categoryId }
          : {}),
        ...(input.locationId !== undefined
          ? { locationId: input.locationId }
          : {}),
      };

      const updated = await tx.equipment.update({
        where: { id },
        data,
        include: { category: true, location: true },
      });

      await recordAuditLog(tx, {
        actorId,
        action: "UPDATE_EQUIPMENT",
        entityType: "Equipment",
        entityId: updated.id,
        metadata: {
          assetCode: updated.assetCode,
          previousStatus: existing.status,
          newStatus: updated.status,
          previousLocationId: existing.locationId,
          newLocationId: updated.locationId,
        },
      });

      return updated;
    });
  } catch (error: unknown) {
    if (getPrismaErrorCode(error) === "P2002") {
      throw new ConflictError(
        "An equipment item with this asset code already exists."
      );
    }
    throw error;
  }
}

export async function archiveEquipment(
  actorId: string,
  id: string,
  input: ArchiveEquipmentInput,
  options: Pick<EquipmentServiceOptions, "client" | "actorEmail"> = {}
): Promise<EquipmentWithRelations> {
  const client: EquipmentDbClient = options.client ?? db;

  return client.$transaction(async (tx) => {
    const existing = await tx.equipment.findUnique({ where: { id } });
    if (!existing) {
      throw new NotFoundError("Equipment not found.");
    }

    if (
      input.isArchived &&
      isDemoAccountEmail(options.actorEmail) &&
      isCoreSeededAssetCode(existing.assetCode)
    ) {
      throw new ForbiddenError(CORE_DEMO_ASSET_PROTECTED_MESSAGE);
    }

    if (input.isArchived && existing.status === "BORROWED") {
      throw new ConflictError(
        "Cannot archive equipment that is currently borrowed."
      );
    }

    const updated = await tx.equipment.update({
      where: { id },
      data: { isArchived: input.isArchived },
      include: { category: true, location: true },
    });

    await recordAuditLog(tx, {
      actorId,
      action: input.isArchived ? "ARCHIVE_EQUIPMENT" : "UNARCHIVE_EQUIPMENT",
      entityType: "Equipment",
      entityId: updated.id,
      metadata: {
        assetCode: updated.assetCode,
        isArchived: updated.isArchived,
      },
    });

    return updated;
  });
}

export async function deleteEquipment(
  actorId: string,
  id: string,
  options: EquipmentServiceOptions = {}
): Promise<Equipment> {
  const client: EquipmentDbClient = options.client ?? db;
  const countBorrows =
    options.countBorrowRequestsByEquipment ?? defaultCountBorrowRequests;
  const countDamages =
    options.countDamageReportsByEquipment ?? defaultCountDamageReports;

  try {
    return await client.$transaction(async (tx) => {
      const existing = await tx.equipment.findUnique({ where: { id } });
      if (!existing) {
        throw new NotFoundError("Equipment not found.");
      }

      if (
        isDemoAccountEmail(options.actorEmail) &&
        isCoreSeededAssetCode(existing.assetCode)
      ) {
        throw new ForbiddenError(CORE_DEMO_ASSET_PROTECTED_MESSAGE);
      }

      if (existing.status === "BORROWED") {
        throw new ConflictError(
          "Cannot delete equipment that is currently borrowed."
        );
      }

      const [borrowCount, damageCount] = await Promise.all([
        countBorrows(tx, id),
        countDamages(tx, id),
      ]);

      if (borrowCount > 0 || damageCount > 0) {
        throw new ConflictError(
          "Equipment with borrow or damage history cannot be deleted. Archive it instead."
        );
      }

      const deleted = await tx.equipment.delete({ where: { id } });

      await recordAuditLog(tx, {
        actorId,
        action: "DELETE_EQUIPMENT",
        entityType: "Equipment",
        entityId: deleted.id,
        metadata: {
          assetCode: deleted.assetCode,
          name: deleted.name,
        },
      });

      return deleted;
    });
  } catch (error: unknown) {
    if (getPrismaErrorCode(error) === "P2003") {
      throw new ConflictError(
        "Equipment with borrow or damage history cannot be deleted. Archive it instead."
      );
    }
    throw error;
  }
}
