import { describe, expect, it } from "vitest";
import { handleApiError, type ApiErrorResponse } from "@/lib/api-response";
import {
  updateProfileSchema,
  updateUserAdminSchema,
} from "@/lib/validations/user.schema";

describe("updateProfileSchema", () => {
  it("accepts valid names and trims leading/trailing whitespace", () => {
    const result = updateProfileSchema.safeParse({ name: "  Ada Lovelace  " });

    expect(result.success).toBe(true);
    if (result.success) {
      expect(result.data).toEqual({ name: "Ada Lovelace" });
    }
  });

  it("accepts boundary lengths of 2 and 100 characters", () => {
    expect(updateProfileSchema.safeParse({ name: "Al" }).success).toBe(true);
    expect(
      updateProfileSchema.safeParse({ name: "A".repeat(100) }).success
    ).toBe(true);
  });

  it("rejects empty, whitespace-only, 1-char, and >100-char names", () => {
    expect(updateProfileSchema.safeParse({ name: "" }).success).toBe(false);
    expect(updateProfileSchema.safeParse({ name: "   " }).success).toBe(false);
    expect(updateProfileSchema.safeParse({ name: "A" }).success).toBe(false);
    expect(
      updateProfileSchema.safeParse({ name: "A".repeat(101) }).success
    ).toBe(false);
  });
});

describe("updateUserAdminSchema", () => {
  it("accepts role-only, isActive-only, and combined payloads", () => {
    const roleOnly = updateUserAdminSchema.safeParse({ role: "LAB_ASSISTANT" });
    expect(roleOnly.success).toBe(true);
    if (roleOnly.success) {
      expect(roleOnly.data).toEqual({ role: "LAB_ASSISTANT" });
    }

    const activeOnly = updateUserAdminSchema.safeParse({ isActive: false });
    expect(activeOnly.success).toBe(true);
    if (activeOnly.success) {
      expect(activeOnly.data).toEqual({ isActive: false });
    }

    const combined = updateUserAdminSchema.safeParse({
      role: "ADMIN",
      isActive: true,
    });
    expect(combined.success).toBe(true);
    if (combined.success) {
      expect(combined.data).toEqual({ role: "ADMIN", isActive: true });
    }
  });

  it("rejects invalid roles and non-boolean isActive values", () => {
    expect(
      updateUserAdminSchema.safeParse({ role: "SUPER_ADMIN" }).success
    ).toBe(false);
    expect(
      updateUserAdminSchema.safeParse({ isActive: "true" }).success
    ).toBe(false);
  });

  it("rejects empty payloads with clear refinement message", () => {
    const result = updateUserAdminSchema.safeParse({});

    expect(result.success).toBe(false);
    if (!result.success) {
      expect(result.error.flatten().formErrors).toContain(
        "At least one field (role or isActive) must be provided."
      );
    }
  });
});

describe("user schemas integration with handleApiError()", () => {
  it("maps a real ZodError from updateProfileSchema to HTTP 400 VALIDATION_ERROR", async () => {
    const parsed = updateProfileSchema.safeParse({ name: "X" });
    expect(parsed.success).toBe(false);
    if (parsed.success) {
      return;
    }

    const response = handleApiError(parsed.error);
    const body = (await response.json()) as ApiErrorResponse;

    expect(response.status).toBe(400);
    expect(body.error.code).toBe("VALIDATION_ERROR");
    expect(body.error.details).toEqual({
      formErrors: [],
      fieldErrors: {
        name: ["Name must be at least 2 characters."],
      },
    });
  });

  it("maps a real thrown ZodError from updateUserAdminSchema to HTTP 400 VALIDATION_ERROR", async () => {
    let caught: unknown;
    try {
      updateUserAdminSchema.parse({});
    } catch (error: unknown) {
      caught = error;
    }

    const response = handleApiError(caught);
    const body = (await response.json()) as ApiErrorResponse;

    expect(response.status).toBe(400);
    expect(body.error.code).toBe("VALIDATION_ERROR");
    expect(body.error.details).toEqual({
      formErrors: ["At least one field (role or isActive) must be provided."],
      fieldErrors: {},
    });
  });
});
