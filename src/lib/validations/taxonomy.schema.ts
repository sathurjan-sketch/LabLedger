import { z } from "zod";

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

const taxonomyNameSchema = z
  .string()
  .trim()
  .min(2, "Name must be at least 2 characters.")
  .max(80, "Name must be at most 80 characters.");

export const createCategorySchema = z
  .object({
    name: taxonomyNameSchema,
    description: optionalTrimmedString(300, "Description"),
  })
  .strict();

export const updateCategorySchema = z
  .object({
    name: taxonomyNameSchema.optional(),
    description: optionalNullableTrimmedString(300, "Description"),
  })
  .strict()
  .refine(
    (data) => data.name !== undefined || data.description !== undefined,
    {
      message: "At least one field must be provided.",
    }
  );

export const createLocationSchema = z
  .object({
    name: taxonomyNameSchema,
    building: optionalTrimmedString(80, "Building"),
    room: optionalTrimmedString(40, "Room"),
  })
  .strict();

export const updateLocationSchema = z
  .object({
    name: taxonomyNameSchema.optional(),
    building: optionalNullableTrimmedString(80, "Building"),
    room: optionalNullableTrimmedString(40, "Room"),
  })
  .strict()
  .refine(
    (data) =>
      data.name !== undefined ||
      data.building !== undefined ||
      data.room !== undefined,
    {
      message: "At least one field must be provided.",
    }
  );

export type CreateCategoryInput = z.infer<typeof createCategorySchema>;
export type UpdateCategoryInput = z.infer<typeof updateCategorySchema>;
export type CreateLocationInput = z.infer<typeof createLocationSchema>;
export type UpdateLocationInput = z.infer<typeof updateLocationSchema>;
