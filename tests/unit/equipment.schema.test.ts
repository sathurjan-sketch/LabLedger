import { describe, expect, it } from "vitest";
import {
  archiveEquipmentSchema,
  createEquipmentSchema,
  equipmentFilterSchema,
  updateEquipmentSchema,
} from "@/lib/validations/equipment.schema";

const VALID_CATEGORY_ID = "clx1234567890abcdef123456";
const VALID_LOCATION_ID = "clxabcdef1234567890abcdef";

describe("createEquipmentSchema", () => {
  it("trims fields, uppercases assetCode, and normalizes blank optional strings to undefined", () => {
    const result = createEquipmentSchema.safeParse({
      assetCode: "  osc-001  ",
      name: "  Tektronix TBS1052C  ",
      serialNumber: "   ",
      description: "  50 MHz digital storage oscilloscope ",
      categoryId: VALID_CATEGORY_ID,
      locationId: VALID_LOCATION_ID,
    });

    expect(result.success).toBe(true);
    if (result.success) {
      expect(result.data).toEqual({
        assetCode: "OSC-001",
        name: "Tektronix TBS1052C",
        serialNumber: undefined,
        description: "50 MHz digital storage oscilloscope",
        categoryId: VALID_CATEGORY_ID,
        locationId: VALID_LOCATION_ID,
      });
    }
  });

  it("rejects invalid assetCode, name, or non-cuid categoryId/locationId", () => {
    expect(
      createEquipmentSchema.safeParse({
        assetCode: "A",
        name: "Valid Name",
        categoryId: VALID_CATEGORY_ID,
        locationId: VALID_LOCATION_ID,
      }).success
    ).toBe(false);

    expect(
      createEquipmentSchema.safeParse({
        assetCode: "OSC-002",
        name: "X",
        categoryId: VALID_CATEGORY_ID,
        locationId: VALID_LOCATION_ID,
      }).success
    ).toBe(false);

    expect(
      createEquipmentSchema.safeParse({
        assetCode: "OSC-002",
        name: "Valid Name",
        categoryId: "not-a-cuid",
        locationId: VALID_LOCATION_ID,
      }).success
    ).toBe(false);

    expect(
      createEquipmentSchema.safeParse({
        assetCode: "OSC-002",
        name: "Valid Name",
        categoryId: VALID_CATEGORY_ID,
        locationId: "bad-id",
      }).success
    ).toBe(false);
  });
});

describe("updateEquipmentSchema", () => {
  it("allows editing fields and valid editable statuses (AVAILABLE, DAMAGED, IN_MAINTENANCE)", () => {
    for (const status of ["AVAILABLE", "DAMAGED", "IN_MAINTENANCE"] as const) {
      const result = updateEquipmentSchema.safeParse({ status });
      expect(result.success).toBe(true);
    }

    const partial = updateEquipmentSchema.safeParse({
      assetCode: "  psu-09 ",
      serialNumber: "   ",
      description: null,
    });
    expect(partial.success).toBe(true);
    if (partial.success) {
      expect(partial.data).toEqual({
        assetCode: "PSU-09",
        serialNumber: null,
        description: null,
      });
    }
  });

  it("rejects setting status to BORROWED directly via equipment edit (T-020)", () => {
    const result = updateEquipmentSchema.safeParse({ status: "BORROWED" });
    expect(result.success).toBe(false);
  });

  it("rejects empty update payloads", () => {
    const result = updateEquipmentSchema.safeParse({});
    expect(result.success).toBe(false);
    if (!result.success) {
      expect(result.error.flatten().formErrors).toContain(
        "At least one field must be provided."
      );
    }
  });
});

describe("archiveEquipmentSchema", () => {
  it("accepts boolean isArchived and rejects invalid values", () => {
    expect(archiveEquipmentSchema.safeParse({ isArchived: true }).success).toBe(
      true
    );
    expect(
      archiveEquipmentSchema.safeParse({ isArchived: false }).success
    ).toBe(true);
    expect(
      archiveEquipmentSchema.safeParse({ isArchived: "true" }).success
    ).toBe(false);
    expect(archiveEquipmentSchema.safeParse({}).success).toBe(false);
  });
});

describe("equipmentFilterSchema", () => {
  it("applies default page and pageSize and accepts valid filter parameters", () => {
    const defaults = equipmentFilterSchema.safeParse({});
    expect(defaults.success).toBe(true);
    if (defaults.success) {
      expect(defaults.data).toEqual({
        search: undefined,
        status: undefined,
        categoryId: undefined,
        locationId: undefined,
        includeArchived: undefined,
        page: 1,
        pageSize: 20,
      });
    }

    const filtered = equipmentFilterSchema.safeParse({
      search: "  tektronix ",
      status: "BORROWED",
      categoryId: VALID_CATEGORY_ID,
      locationId: VALID_LOCATION_ID,
      includeArchived: true,
      page: "2",
      pageSize: "50",
    });
    expect(filtered.success).toBe(true);
    if (filtered.success) {
      expect(filtered.data).toEqual({
        search: "tektronix",
        status: "BORROWED",
        categoryId: VALID_CATEGORY_ID,
        locationId: VALID_LOCATION_ID,
        includeArchived: true,
        page: 2,
        pageSize: 50,
      });
    }
  });

  it("rejects invalid status or out-of-range pageSize", () => {
    expect(
      equipmentFilterSchema.safeParse({ status: "RETIRED" }).success
    ).toBe(false);
    expect(equipmentFilterSchema.safeParse({ page: 0 }).success).toBe(false);
    expect(equipmentFilterSchema.safeParse({ pageSize: 101 }).success).toBe(
      false
    );
  });
});
