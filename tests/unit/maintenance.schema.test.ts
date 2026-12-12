import { describe, expect, it } from "vitest";
import {
  createDamageReportSchema,
  damageReportFilterSchema,
  resolveDamageReportSchema,
  verifyDamageReportSchema,
} from "@/lib/validations/maintenance.schema";

const VALID_EQUIPMENT_ID = "clx1234567890abcdef123456";

describe("createDamageReportSchema", () => {
  it("accepts valid cuid equipmentId and trimmed description", () => {
    const result = createDamageReportSchema.safeParse({
      equipmentId: VALID_EQUIPMENT_ID,
      description: "  Channel 2 BNC connector is loose  ",
    });

    expect(result.success).toBe(true);
    if (result.success) {
      expect(result.data).toEqual({
        equipmentId: VALID_EQUIPMENT_ID,
        description: "Channel 2 BNC connector is loose",
      });
    }
  });

  it("rejects invalid equipmentId and too-short/too-long descriptions", () => {
    expect(
      createDamageReportSchema.safeParse({
        equipmentId: "bad-id",
        description: "Broken screen",
      }).success
    ).toBe(false);

    expect(
      createDamageReportSchema.safeParse({
        equipmentId: VALID_EQUIPMENT_ID,
        description: "Bad",
      }).success
    ).toBe(false);

    expect(
      createDamageReportSchema.safeParse({
        equipmentId: VALID_EQUIPMENT_ID,
        description: "D".repeat(1001),
      }).success
    ).toBe(false);
  });
});

describe("verifyDamageReportSchema", () => {
  it("accepts DAMAGED and IN_MAINTENANCE target statuses and normalizes blank repairNotes", () => {
    const damaged = verifyDamageReportSchema.safeParse({
      targetStatus: "DAMAGED",
      repairNotes: "   ",
    });
    expect(damaged.success).toBe(true);
    if (damaged.success) {
      expect(damaged.data).toEqual({
        targetStatus: "DAMAGED",
        repairNotes: undefined,
      });
    }

    const maintenance = verifyDamageReportSchema.safeParse({
      targetStatus: "IN_MAINTENANCE",
      repairNotes: "  Ordered replacement BNC jack  ",
    });
    expect(maintenance.success).toBe(true);
    if (maintenance.success) {
      expect(maintenance.data).toEqual({
        targetStatus: "IN_MAINTENANCE",
        repairNotes: "Ordered replacement BNC jack",
      });
    }
  });

  it("rejects disallowed target statuses such as AVAILABLE or BORROWED", () => {
    expect(
      verifyDamageReportSchema.safeParse({ targetStatus: "AVAILABLE" }).success
    ).toBe(false);
    expect(
      verifyDamageReportSchema.safeParse({ targetStatus: "BORROWED" }).success
    ).toBe(false);
  });
});

describe("resolveDamageReportSchema", () => {
  it("requires non-empty repairNotes (2–1000 chars)", () => {
    const ok = resolveDamageReportSchema.safeParse({
      repairNotes: "  Replaced BNC jack and calibrated output  ",
    });
    expect(ok.success).toBe(true);
    if (ok.success) {
      expect(ok.data.repairNotes).toBe(
        "Replaced BNC jack and calibrated output"
      );
    }

    expect(resolveDamageReportSchema.safeParse({ repairNotes: "" }).success).toBe(
      false
    );
    expect(
      resolveDamageReportSchema.safeParse({ repairNotes: "X" }).success
    ).toBe(false);
    expect(
      resolveDamageReportSchema.safeParse({ repairNotes: "R".repeat(1001) })
        .success
    ).toBe(false);
  });
});

describe("damageReportFilterSchema", () => {
  it("applies default pagination and validates status and bounds", () => {
    const defaults = damageReportFilterSchema.safeParse({});
    expect(defaults.success).toBe(true);
    if (defaults.success) {
      expect(defaults.data).toEqual({
        status: undefined,
        equipmentId: undefined,
        reportedById: undefined,
        page: 1,
        pageSize: 20,
      });
    }

    const filtered = damageReportFilterSchema.safeParse({
      status: "PENDING_VERIFICATION",
      page: "2",
      pageSize: "50",
    });
    expect(filtered.success).toBe(true);

    expect(
      damageReportFilterSchema.safeParse({ status: "UNKNOWN" }).success
    ).toBe(false);
    expect(damageReportFilterSchema.safeParse({ page: 0 }).success).toBe(false);
    expect(damageReportFilterSchema.safeParse({ pageSize: 101 }).success).toBe(
      false
    );
  });
});
