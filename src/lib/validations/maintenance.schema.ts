import { z } from "zod";

export const damageStatusSchema = z.enum([
  "PENDING_VERIFICATION",
  "VERIFIED",
  "IN_REPAIR",
  "RESOLVED",
]);

export const verifyTargetStatusSchema = z.enum(["DAMAGED", "IN_MAINTENANCE"]);

function optionalTrimmedString(max: number, label: string) {
  return z
    .string()
    .trim()
    .max(max, `${label} must be at most ${max} characters.`)
    .transform((value) => (value.length === 0 ? undefined : value))
    .optional();
}

export const createDamageReportSchema = z
  .object({
    equipmentId: z.string().trim().cuid("Equipment must be a valid ID."),
    description: z
      .string()
      .trim()
      .min(5, "Description must be at least 5 characters.")
      .max(1000, "Description must be at most 1000 characters."),
  })
  .strict();

export const verifyDamageReportSchema = z
  .object({
    targetStatus: verifyTargetStatusSchema,
    repairNotes: optionalTrimmedString(1000, "Repair notes"),
  })
  .strict();

export const resolveDamageReportSchema = z
  .object({
    repairNotes: z
      .string()
      .trim()
      .min(2, "Repair notes must be at least 2 characters.")
      .max(1000, "Repair notes must be at most 1000 characters."),
  })
  .strict();

export const damageReportFilterSchema = z.object({
  status: damageStatusSchema.optional(),
  equipmentId: optionalTrimmedString(50, "Equipment ID"),
  reportedById: optionalTrimmedString(50, "Reporter ID"),
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(100).default(20),
});

export type CreateDamageReportInput = z.infer<typeof createDamageReportSchema>;
export type VerifyDamageReportInput = z.infer<typeof verifyDamageReportSchema>;
export type ResolveDamageReportInput = z.infer<
  typeof resolveDamageReportSchema
>;
export type DamageReportFilterInput = z.infer<typeof damageReportFilterSchema>;
