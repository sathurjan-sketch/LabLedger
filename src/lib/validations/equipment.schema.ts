import { z } from "zod";

export const equipmentStatusSchema = z.enum([
  "AVAILABLE",
  "BORROWED",
  "DAMAGED",
  "IN_MAINTENANCE",
]);

export const editableEquipmentStatusSchema = z.enum([
  "AVAILABLE",
  "DAMAGED",
  "IN_MAINTENANCE",
]);

const assetCodeSchema = z
  .string()
  .trim()
  .min(2, "Asset code must be at least 2 characters.")
  .max(50, "Asset code must be at most 50 characters.")
  .transform((value) => value.toUpperCase());

const equipmentNameSchema = z
  .string()
  .trim()
  .min(2, "Name must be at least 2 characters.")
  .max(120, "Name must be at most 120 characters.");

function optionalTrimmedString(max: number, label: string) {
  return z
    .string()
    .trim()
    .max(max, `${label} must be at most ${max} characters.`)
    .transform((value) => (value.length === 0 ? undefined : value))
    .optional();
}

function optionalNullableTrimmedString(max: number, label: string) {
  return z
    .string()
    .trim()
    .max(max, `${label} must be at most ${max} characters.`)
    .transform((value) => (value.length === 0 ? null : value))
    .nullable()
    .optional();
}

const cuidSchema = (label: string) =>
  z.string().trim().cuid(`${label} must be a valid ID.`);

export const createEquipmentSchema = z
  .object({
    assetCode: assetCodeSchema,
    name: equipmentNameSchema,
    serialNumber: optionalTrimmedString(100, "Serial number"),
    description: optionalTrimmedString(1000, "Description"),
    categoryId: cuidSchema("Category"),
    locationId: cuidSchema("Location"),
  })
  .strict();

export const updateEquipmentSchema = z
  .object({
    assetCode: assetCodeSchema.optional(),
    name: equipmentNameSchema.optional(),
    serialNumber: optionalNullableTrimmedString(100, "Serial number"),
    description: optionalNullableTrimmedString(1000, "Description"),
    status: editableEquipmentStatusSchema.optional(),
    categoryId: cuidSchema("Category").optional(),
    locationId: cuidSchema("Location").optional(),
  })
  .strict()
  .refine(
    (data) =>
      data.assetCode !== undefined ||
      data.name !== undefined ||
      data.serialNumber !== undefined ||
      data.description !== undefined ||
      data.status !== undefined ||
      data.categoryId !== undefined ||
      data.locationId !== undefined,
    {
      message: "At least one field must be provided.",
    }
  );

export const archiveEquipmentSchema = z
  .object({
    isArchived: z.boolean(),
  })
  .strict();

export const equipmentFilterSchema = z.object({
  search: optionalTrimmedString(120, "Search"),
  status: equipmentStatusSchema.optional(),
  categoryId: optionalTrimmedString(50, "Category ID"),
  locationId: optionalTrimmedString(50, "Location ID"),
  includeArchived: z.boolean().optional(),
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(100).default(20),
});

export type CreateEquipmentInput = z.infer<typeof createEquipmentSchema>;
export type UpdateEquipmentInput = z.infer<typeof updateEquipmentSchema>;
export type ArchiveEquipmentInput = z.infer<typeof archiveEquipmentSchema>;
export type EquipmentFilterInput = z.infer<typeof equipmentFilterSchema>;
