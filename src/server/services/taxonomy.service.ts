import type { Category, Location, Prisma } from "@prisma/client";
import { db } from "@/lib/db";
import { ConflictError, NotFoundError } from "@/lib/errors";
import type {
  CreateCategoryInput,
  CreateLocationInput,
  UpdateCategoryInput,
  UpdateLocationInput,
} from "@/lib/validations/taxonomy.schema";
import {
  recordAuditLog,
  type AuditDbClient,
} from "@/server/services/audit.service";

export type TaxonomyTransactionClient = Pick<
  Prisma.TransactionClient,
  "category" | "location"
> &
  Partial<Pick<Prisma.TransactionClient, "equipment">> &
  AuditDbClient;

export interface TaxonomyDbClient {
  category: Pick<Prisma.TransactionClient["category"], "findMany">;
  location: Pick<Prisma.TransactionClient["location"], "findMany">;
  $transaction: <T>(
    callback: (tx: TaxonomyTransactionClient) => Promise<T>
  ) => Promise<T>;
}

export interface TaxonomyServiceOptions {
  client?: TaxonomyDbClient;
  countEquipmentByCategory?: (
    tx: TaxonomyTransactionClient,
    categoryId: string
  ) => Promise<number>;
  countEquipmentByLocation?: (
    tx: TaxonomyTransactionClient,
    locationId: string
  ) => Promise<number>;
}

const defaultCountEquipmentByCategory = async (
  tx: TaxonomyTransactionClient,
  categoryId: string
): Promise<number> => {
  if (!tx.equipment) {
    return 0;
  }
  return tx.equipment.count({ where: { categoryId } });
};

const defaultCountEquipmentByLocation = async (
  tx: TaxonomyTransactionClient,
  locationId: string
): Promise<number> => {
  if (!tx.equipment) {
    return 0;
  }
  return tx.equipment.count({ where: { locationId } });
};

function getPrismaErrorCode(error: unknown): string | null {
  if (typeof error !== "object" || error === null) {
    return null;
  }
  const candidate = error as Record<string, unknown>;
  return typeof candidate.code === "string" ? candidate.code : null;
}

export async function listCategories(
  options: Pick<TaxonomyServiceOptions, "client"> = {}
): Promise<Category[]> {
  const client: TaxonomyDbClient = options.client ?? db;
  return client.category.findMany({
    orderBy: { name: "asc" },
  });
}

export async function createCategory(
  actorId: string,
  input: CreateCategoryInput,
  options: Pick<TaxonomyServiceOptions, "client"> = {}
): Promise<Category> {
  const client: TaxonomyDbClient = options.client ?? db;
  const trimmedName = input.name.trim();
  const normalizedDescription = input.description?.trim() || null;

  try {
    return await client.$transaction(async (tx) => {
      const duplicate = await tx.category.findFirst({
        where: { name: { equals: trimmedName, mode: "insensitive" } },
      });
      if (duplicate) {
        throw new ConflictError("A category with this name already exists.");
      }

      const created = await tx.category.create({
        data: {
          name: trimmedName,
          description: normalizedDescription,
        },
      });

      await recordAuditLog(tx, {
        actorId,
        action: "CREATE_CATEGORY",
        entityType: "Category",
        entityId: created.id,
        metadata: {
          name: created.name,
          description: created.description,
        },
      });

      return created;
    });
  } catch (error: unknown) {
    if (getPrismaErrorCode(error) === "P2002") {
      throw new ConflictError("A category with this name already exists.");
    }
    throw error;
  }
}

export async function updateCategory(
  actorId: string,
  id: string,
  input: UpdateCategoryInput,
  options: Pick<TaxonomyServiceOptions, "client"> = {}
): Promise<Category> {
  const client: TaxonomyDbClient = options.client ?? db;
  const trimmedName =
    input.name !== undefined ? input.name.trim() : undefined;

  try {
    return await client.$transaction(async (tx) => {
      const existing = await tx.category.findUnique({ where: { id } });
      if (!existing) {
        throw new NotFoundError("Category not found.");
      }

      if (trimmedName !== undefined) {
        const duplicate = await tx.category.findFirst({
          where: {
            name: { equals: trimmedName, mode: "insensitive" },
            NOT: { id },
          },
        });
        if (duplicate) {
          throw new ConflictError("A category with this name already exists.");
        }
      }

      const data: Prisma.CategoryUpdateInput = {
        ...(trimmedName !== undefined ? { name: trimmedName } : {}),
        ...(input.description !== undefined
          ? { description: input.description }
          : {}),
      };

      const updated = await tx.category.update({
        where: { id },
        data,
      });

      await recordAuditLog(tx, {
        actorId,
        action: "UPDATE_CATEGORY",
        entityType: "Category",
        entityId: updated.id,
        metadata: {
          previousName: existing.name,
          newName: updated.name,
          previousDescription: existing.description,
          newDescription: updated.description,
        },
      });

      return updated;
    });
  } catch (error: unknown) {
    if (getPrismaErrorCode(error) === "P2002") {
      throw new ConflictError("A category with this name already exists.");
    }
    throw error;
  }
}

export async function deleteCategory(
  actorId: string,
  id: string,
  options: Pick<
    TaxonomyServiceOptions,
    "client" | "countEquipmentByCategory"
  > = {}
): Promise<Category> {
  const client: TaxonomyDbClient = options.client ?? db;
  const countEquipment =
    options.countEquipmentByCategory ?? defaultCountEquipmentByCategory;

  try {
    return await client.$transaction(async (tx) => {
      const existing = await tx.category.findUnique({ where: { id } });
      if (!existing) {
        throw new NotFoundError("Category not found.");
      }

      const equipmentCount = await countEquipment(tx, id);
      if (equipmentCount > 0) {
        throw new ConflictError(
          "Cannot delete a category that is still assigned to equipment."
        );
      }

      const deleted = await tx.category.delete({ where: { id } });

      await recordAuditLog(tx, {
        actorId,
        action: "DELETE_CATEGORY",
        entityType: "Category",
        entityId: deleted.id,
        metadata: {
          name: deleted.name,
        },
      });

      return deleted;
    });
  } catch (error: unknown) {
    if (getPrismaErrorCode(error) === "P2003") {
      throw new ConflictError(
        "Cannot delete a category that is still assigned to equipment."
      );
    }
    throw error;
  }
}

export async function listLocations(
  options: Pick<TaxonomyServiceOptions, "client"> = {}
): Promise<Location[]> {
  const client: TaxonomyDbClient = options.client ?? db;
  return client.location.findMany({
    orderBy: { name: "asc" },
  });
}

export async function createLocation(
  actorId: string,
  input: CreateLocationInput,
  options: Pick<TaxonomyServiceOptions, "client"> = {}
): Promise<Location> {
  const client: TaxonomyDbClient = options.client ?? db;
  const trimmedName = input.name.trim();
  const normalizedBuilding = input.building?.trim() || null;
  const normalizedRoom = input.room?.trim() || null;

  try {
    return await client.$transaction(async (tx) => {
      const duplicate = await tx.location.findFirst({
        where: { name: { equals: trimmedName, mode: "insensitive" } },
      });
      if (duplicate) {
        throw new ConflictError("A location with this name already exists.");
      }

      const created = await tx.location.create({
        data: {
          name: trimmedName,
          building: normalizedBuilding,
          room: normalizedRoom,
        },
      });

      await recordAuditLog(tx, {
        actorId,
        action: "CREATE_LOCATION",
        entityType: "Location",
        entityId: created.id,
        metadata: {
          name: created.name,
          building: created.building,
          room: created.room,
        },
      });

      return created;
    });
  } catch (error: unknown) {
    if (getPrismaErrorCode(error) === "P2002") {
      throw new ConflictError("A location with this name already exists.");
    }
    throw error;
  }
}

export async function updateLocation(
  actorId: string,
  id: string,
  input: UpdateLocationInput,
  options: Pick<TaxonomyServiceOptions, "client"> = {}
): Promise<Location> {
  const client: TaxonomyDbClient = options.client ?? db;
  const trimmedName =
    input.name !== undefined ? input.name.trim() : undefined;

  try {
    return await client.$transaction(async (tx) => {
      const existing = await tx.location.findUnique({ where: { id } });
      if (!existing) {
        throw new NotFoundError("Location not found.");
      }

      if (trimmedName !== undefined) {
        const duplicate = await tx.location.findFirst({
          where: {
            name: { equals: trimmedName, mode: "insensitive" },
            NOT: { id },
          },
        });
        if (duplicate) {
          throw new ConflictError("A location with this name already exists.");
        }
      }

      const data: Prisma.LocationUpdateInput = {
        ...(trimmedName !== undefined ? { name: trimmedName } : {}),
        ...(input.building !== undefined ? { building: input.building } : {}),
        ...(input.room !== undefined ? { room: input.room } : {}),
      };

      const updated = await tx.location.update({
        where: { id },
        data,
      });

      await recordAuditLog(tx, {
        actorId,
        action: "UPDATE_LOCATION",
        entityType: "Location",
        entityId: updated.id,
        metadata: {
          previousName: existing.name,
          newName: updated.name,
          previousBuilding: existing.building,
          newBuilding: updated.building,
          previousRoom: existing.room,
          newRoom: updated.room,
        },
      });

      return updated;
    });
  } catch (error: unknown) {
    if (getPrismaErrorCode(error) === "P2002") {
      throw new ConflictError("A location with this name already exists.");
    }
    throw error;
  }
}

export async function deleteLocation(
  actorId: string,
  id: string,
  options: Pick<
    TaxonomyServiceOptions,
    "client" | "countEquipmentByLocation"
  > = {}
): Promise<Location> {
  const client: TaxonomyDbClient = options.client ?? db;
  const countEquipment =
    options.countEquipmentByLocation ?? defaultCountEquipmentByLocation;

  try {
    return await client.$transaction(async (tx) => {
      const existing = await tx.location.findUnique({ where: { id } });
      if (!existing) {
        throw new NotFoundError("Location not found.");
      }

      const equipmentCount = await countEquipment(tx, id);
      if (equipmentCount > 0) {
        throw new ConflictError(
          "Cannot delete a location that is still assigned to equipment."
        );
      }

      const deleted = await tx.location.delete({ where: { id } });

      await recordAuditLog(tx, {
        actorId,
        action: "DELETE_LOCATION",
        entityType: "Location",
        entityId: deleted.id,
        metadata: {
          name: deleted.name,
        },
      });

      return deleted;
    });
  } catch (error: unknown) {
    if (getPrismaErrorCode(error) === "P2003") {
      throw new ConflictError(
        "Cannot delete a location that is still assigned to equipment."
      );
    }
    throw error;
  }
}
