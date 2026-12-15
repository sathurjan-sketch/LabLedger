import { z } from "zod";

export const MAX_BORROW_DAYS = 7;
export const MAX_BORROW_WINDOW_MS = MAX_BORROW_DAYS * 24 * 60 * 60 * 1000;

export const borrowStatusSchema = z.enum([
  "PENDING",
  "APPROVED",
  "REJECTED",
  "CANCELLED",
  "ISSUED",
  "RETURNED",
]);

export const returnConditionSchema = z.enum(["GOOD", "DAMAGED"]);

function optionalTrimmedString(max: number, label: string) {
  return z
    .string()
    .trim()
    .max(max, `${label} must be at most ${max} characters.`)
    .transform((value) => (value.length === 0 ? undefined : value))
    .optional();
}

export const createBorrowRequestSchema = z
  .object({
    equipmentId: z
      .string()
      .trim()
      .cuid("Equipment must be a valid ID."),
    dueDate: z.coerce.date({
      errorMap: () => ({ message: "Due date must be a valid date." }),
    }),
    purpose: optionalTrimmedString(500, "Purpose"),
  })
  .strict()
  .superRefine((data, ctx) => {
    const nowMs = Date.now();
    const dueMs = data.dueDate.getTime();

    if (dueMs <= nowMs) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["dueDate"],
        message: "Due date must be in the future.",
      });
      return;
    }

    if (dueMs > nowMs + MAX_BORROW_WINDOW_MS) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["dueDate"],
        message: "Due date cannot be more than 7 days from now.",
      });
    }
  });

export const rejectBorrowRequestSchema = z
  .object({
    rejectionReason: z
      .string()
      .trim()
      .min(2, "Rejection reason must be at least 2 characters.")
      .max(500, "Rejection reason must be at most 500 characters."),
  })
  .strict();

export const returnBorrowRequestSchema = z
  .object({
    returnCondition: returnConditionSchema,
    returnNotes: optionalTrimmedString(500, "Return notes"),
  })
  .strict()
  .superRefine((data, ctx) => {
    if (
      data.returnCondition === "DAMAGED" &&
      (!data.returnNotes || data.returnNotes.trim().length < 2)
    ) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["returnNotes"],
        message: "Return notes are required when returning damaged equipment.",
      });
    }
  });

export const borrowFilterSchema = z.object({
  status: borrowStatusSchema.optional(),
  equipmentId: optionalTrimmedString(50, "Equipment ID"),
  studentId: optionalTrimmedString(50, "Student ID"),
  overdueOnly: z.boolean().optional(),
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(100).default(20),
});

export type CreateBorrowRequestInput = z.infer<
  typeof createBorrowRequestSchema
>;
export type RejectBorrowRequestInput = z.infer<
  typeof rejectBorrowRequestSchema
>;
export type ReturnBorrowRequestInput = z.infer<
  typeof returnBorrowRequestSchema
>;
export type BorrowFilterInput = z.infer<typeof borrowFilterSchema>;
