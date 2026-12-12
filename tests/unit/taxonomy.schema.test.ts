import { describe, expect, it } from "vitest";
import {
  createCategorySchema,
  createLocationSchema,
  updateCategorySchema,
  updateLocationSchema,
} from "@/lib/validations/taxonomy.schema";

describe("createCategorySchema", () => {
  it("trims name and description and normalizes empty description to undefined", () => {
    const withDesc = createCategorySchema.safeParse({
      name: "  Oscilloscopes  ",
      description: "  Digital storage scopes  ",
    });
    expect(withDesc.success).toBe(true);
    if (withDesc.success) {
      expect(withDesc.data).toEqual({
        name: "Oscilloscopes",
        description: "Digital storage scopes",
      });
    }

    const emptyDesc = createCategorySchema.safeParse({
      name: "Microcontrollers",
      description: "   ",
    });
    expect(emptyDesc.success).toBe(true);
    if (emptyDesc.success) {
      expect(emptyDesc.data).toEqual({
        name: "Microcontrollers",
        description: undefined,
      });
    }
  });

  it("rejects blank, too-short, or oversized category fields", () => {
    expect(createCategorySchema.safeParse({ name: "" }).success).toBe(false);
    expect(createCategorySchema.safeParse({ name: " " }).success).toBe(false);
    expect(createCategorySchema.safeParse({ name: "A" }).success).toBe(false);
    expect(
      createCategorySchema.safeParse({ name: "A".repeat(81) }).success
    ).toBe(false);
    expect(
      createCategorySchema.safeParse({
        name: "Valid",
        description: "D".repeat(301),
      }).success
    ).toBe(false);
  });
});

describe("updateCategorySchema", () => {
  it("accepts partial updates including nullable description", () => {
    const nameOnly = updateCategorySchema.safeParse({ name: "  Multimeters " });
    expect(nameOnly.success).toBe(true);
    if (nameOnly.success) {
      expect(nameOnly.data).toEqual({ name: "Multimeters" });
    }

    const clearDesc = updateCategorySchema.safeParse({ description: null });
    expect(clearDesc.success).toBe(true);
    if (clearDesc.success) {
      expect(clearDesc.data).toEqual({ description: null });
    }

    const blankDesc = updateCategorySchema.safeParse({ description: "   " });
    expect(blankDesc.success).toBe(true);
    if (blankDesc.success) {
      expect(blankDesc.data).toEqual({ description: null });
    }
  });

  it("rejects empty update payloads", () => {
    const result = updateCategorySchema.safeParse({});
    expect(result.success).toBe(false);
    if (!result.success) {
      expect(result.error.flatten().formErrors).toContain(
        "At least one field must be provided."
      );
    }
  });
});

describe("createLocationSchema", () => {
  it("trims fields and normalizes empty optional building/room to undefined", () => {
    const result = createLocationSchema.safeParse({
      name: "  Electronics Lab A ",
      building: "  Engineering Hall ",
      room: "   ",
    });

    expect(result.success).toBe(true);
    if (result.success) {
      expect(result.data).toEqual({
        name: "Electronics Lab A",
        building: "Engineering Hall",
        room: undefined,
      });
    }
  });

  it("enforces length bounds on name, building, and room", () => {
    expect(createLocationSchema.safeParse({ name: "A" }).success).toBe(false);
    expect(
      createLocationSchema.safeParse({ name: "A".repeat(81) }).success
    ).toBe(false);
    expect(
      createLocationSchema.safeParse({
        name: "Lab A",
        building: "B".repeat(81),
      }).success
    ).toBe(false);
    expect(
      createLocationSchema.safeParse({
        name: "Lab A",
        room: "R".repeat(41),
      }).success
    ).toBe(false);
  });
});

describe("updateLocationSchema", () => {
  it("accepts partial and nullable field updates", () => {
    const roomClear = updateLocationSchema.safeParse({
      room: null,
      building: "  North Wing ",
    });

    expect(roomClear.success).toBe(true);
    if (roomClear.success) {
      expect(roomClear.data).toEqual({
        room: null,
        building: "North Wing",
      });
    }
  });

  it("rejects empty update payloads", () => {
    const result = updateLocationSchema.safeParse({});
    expect(result.success).toBe(false);
    if (!result.success) {
      expect(result.error.flatten().formErrors).toContain(
        "At least one field must be provided."
      );
    }
  });
});
