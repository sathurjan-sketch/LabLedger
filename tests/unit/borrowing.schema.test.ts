import { describe, expect, it } from "vitest";
import { isOverdue } from "@/lib/utils";
import {
  borrowFilterSchema,
  createBorrowRequestSchema,
  MAX_BORROW_WINDOW_MS,
  rejectBorrowRequestSchema,
  returnBorrowRequestSchema,
} from "@/lib/validations/borrowing.schema";

const VALID_EQUIPMENT_ID = "clx1234567890abcdef123456";

describe("createBorrowRequestSchema (BR-04)", () => {
  it("accepts a future dueDate within 7 days and normalizes blank purpose", () => {
    const dueDate = new Date(Date.now() + 3 * 24 * 60 * 60 * 1000);
    const result = createBorrowRequestSchema.safeParse({
      equipmentId: VALID_EQUIPMENT_ID,
      dueDate: dueDate.toISOString(),
      purpose: "   ",
    });

    expect(result.success).toBe(true);
    if (result.success) {
      expect(result.data.equipmentId).toBe(VALID_EQUIPMENT_ID);
      expect(result.data.dueDate).toBeInstanceOf(Date);
      expect(result.data.purpose).toBeUndefined();
    }
  });

  it("rejects dueDate in the past or more than 7 days ahead (BR-04)", () => {
    const pastDate = new Date(Date.now() - 60_000);
    const pastResult = createBorrowRequestSchema.safeParse({
      equipmentId: VALID_EQUIPMENT_ID,
      dueDate: pastDate.toISOString(),
    });
    expect(pastResult.success).toBe(false);

    const tooFarDate = new Date(Date.now() + MAX_BORROW_WINDOW_MS + 60_000);
    const tooFarResult = createBorrowRequestSchema.safeParse({
      equipmentId: VALID_EQUIPMENT_ID,
      dueDate: tooFarDate.toISOString(),
    });
    expect(tooFarResult.success).toBe(false);
  });

  it("rejects invalid equipmentId or invalid dueDate", () => {
    expect(
      createBorrowRequestSchema.safeParse({
        equipmentId: "not-a-cuid",
        dueDate: new Date(Date.now() + 86_400_000).toISOString(),
      }).success
    ).toBe(false);

    expect(
      createBorrowRequestSchema.safeParse({
        equipmentId: VALID_EQUIPMENT_ID,
        dueDate: "not-a-date",
      }).success
    ).toBe(false);
  });
});

describe("rejectBorrowRequestSchema", () => {
  it("accepts valid trimmed rejectionReason and rejects blank/too-short reasons", () => {
    const ok = rejectBorrowRequestSchema.safeParse({
      rejectionReason: "  Needed for lab exam  ",
    });
    expect(ok.success).toBe(true);
    if (ok.success) {
      expect(ok.data.rejectionReason).toBe("Needed for lab exam");
    }

    expect(
      rejectBorrowRequestSchema.safeParse({ rejectionReason: "" }).success
    ).toBe(false);
    expect(
      rejectBorrowRequestSchema.safeParse({ rejectionReason: "A" }).success
    ).toBe(false);
  });
});

describe("returnBorrowRequestSchema", () => {
  it("allows GOOD returns without returnNotes", () => {
    const result = returnBorrowRequestSchema.safeParse({
      returnCondition: "GOOD",
      returnNotes: "",
    });
    expect(result.success).toBe(true);
    if (result.success) {
      expect(result.data).toEqual({
        returnCondition: "GOOD",
        returnNotes: undefined,
      });
    }
  });

  it("requires non-empty returnNotes when returnCondition is DAMAGED", () => {
    expect(
      returnBorrowRequestSchema.safeParse({
        returnCondition: "DAMAGED",
        returnNotes: "   ",
      }).success
    ).toBe(false);

    const withNotes = returnBorrowRequestSchema.safeParse({
      returnCondition: "DAMAGED",
      returnNotes: "  Probe tip bent during testing  ",
    });
    expect(withNotes.success).toBe(true);
    if (withNotes.success) {
      expect(withNotes.data).toEqual({
        returnCondition: "DAMAGED",
        returnNotes: "Probe tip bent during testing",
      });
    }
  });
});

describe("borrowFilterSchema", () => {
  it("applies default pagination and validates filter options", () => {
    const defaults = borrowFilterSchema.safeParse({});
    expect(defaults.success).toBe(true);
    if (defaults.success) {
      expect(defaults.data).toEqual({
        status: undefined,
        equipmentId: undefined,
        studentId: undefined,
        overdueOnly: undefined,
        page: 1,
        pageSize: 20,
      });
    }

    expect(borrowFilterSchema.safeParse({ status: "INVALID" }).success).toBe(
      false
    );
    expect(borrowFilterSchema.safeParse({ page: 0 }).success).toBe(false);
    expect(borrowFilterSchema.safeParse({ pageSize: 101 }).success).toBe(false);
  });
});

describe("isOverdue (BR-06)", () => {
  const now = new Date("2026-12-12T12:00:00.000Z");

  it("flags ISSUED loans whose dueDate is strictly in the past", () => {
    expect(isOverdue("ISSUED", new Date("2026-12-12T11:59:59.000Z"), now)).toBe(
      true
    );
    expect(isOverdue("ISSUED", new Date("2026-12-12T12:00:00.000Z"), now)).toBe(
      false
    );
    expect(isOverdue("ISSUED", new Date("2026-12-13T12:00:00.000Z"), now)).toBe(
      false
    );
  });

  it("never flags non-ISSUED statuses as overdue even when dueDate has passed", () => {
    const past = new Date("2026-12-01T00:00:00.000Z");
    for (const status of [
      "PENDING",
      "APPROVED",
      "REJECTED",
      "CANCELLED",
      "RETURNED",
    ] as const) {
      expect(isOverdue(status, past, now)).toBe(false);
    }
  });
});
