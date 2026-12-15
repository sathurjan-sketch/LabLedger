import { z } from "zod";

export const userRoleSchema = z.enum(["STUDENT", "LAB_ASSISTANT", "ADMIN"]);

export const updateProfileSchema = z
  .object({
    name: z
      .string()
      .trim()
      .min(2, "Name must be at least 2 characters.")
      .max(100, "Name must be at most 100 characters."),
  })
  .strict();

export const updateUserAdminSchema = z
  .object({
    role: userRoleSchema.optional(),
    isActive: z.boolean().optional(),
  })
  .strict()
  .refine(
    (data) => data.role !== undefined || data.isActive !== undefined,
    {
      message: "At least one field (role or isActive) must be provided.",
    }
  );

export type UpdateProfileInput = z.infer<typeof updateProfileSchema>;
export type UpdateUserAdminInput = z.infer<typeof updateUserAdminSchema>;
