import type { User } from "@prisma/client";
import { describe, expect, it, vi } from "vitest";

vi.mock("@clerk/nextjs/server", () => ({
  auth: vi.fn(async () => ({ userId: null })),
}));

import {
  created,
  handleApiError,
  ok,
  type ApiErrorResponse,
  type ApiSuccessResponse,
} from "@/lib/api-response";
import { createAuthHelpers } from "@/lib/auth";
import {
  AppError,
  ConflictError,
  ForbiddenError,
  NotFoundError,
  UnauthorizedError,
  ValidationError,
} from "@/lib/errors";

function makeUser(overrides: Partial<User> = {}): User {
  const now = new Date("2026-12-12T00:00:00.000Z");
  return {
    id: "user_1",
    clerkId: "clerk_user_1",
    email: "student@university.edu",
    name: "Test Student",
    role: "STUDENT",
    isActive: true,
    createdAt: now,
    updatedAt: now,
    ...overrides,
  };
}

class MockZodError extends Error {
  readonly issues: ReadonlyArray<{
    readonly path: ReadonlyArray<PropertyKey>;
    readonly message: string;
  }>;

  constructor(
    issues: ReadonlyArray<{
      readonly path: ReadonlyArray<PropertyKey>;
      readonly message: string;
    }>,
    private readonly withFlatten = true
  ) {
    super("Zod validation failed");
    this.name = "ZodError";
    this.issues = issues;
  }

  flatten(): {
    formErrors: string[];
    fieldErrors: Record<string, string[] | undefined>;
  } {
    if (!this.withFlatten) {
      throw new Error("Should not be called");
    }
    const formErrors: string[] = [];
    const fieldErrors: Record<string, string[] | undefined> = {};
    for (const issue of this.issues) {
      if (issue.path.length === 0) {
        formErrors.push(issue.message);
      } else {
        const key = String(issue.path[0]);
        const list = fieldErrors[key] ?? [];
        list.push(issue.message);
        fieldErrors[key] = list;
      }
    }
    return { formErrors, fieldErrors };
  }
}

describe("ok() and created()", () => {
  it("ok() returns HTTP 200 with { data } envelope by default", async () => {
    const response = ok({ id: "eq_1", name: "Oscilloscope" });
    const body = (await response.json()) as ApiSuccessResponse<{
      id: string;
      name: string;
    }>;

    expect(response.status).toBe(200);
    expect(body).toEqual({ data: { id: "eq_1", name: "Oscilloscope" } });
  });

  it("ok() supports a custom HTTP status code", async () => {
    const response = ok({ queued: true }, 202);
    const body = (await response.json()) as ApiSuccessResponse<{
      queued: boolean;
    }>;

    expect(response.status).toBe(202);
    expect(body).toEqual({ data: { queued: true } });
  });

  it("created() returns HTTP 201 with { data } envelope", async () => {
    const response = created({ id: "cat_1" });
    const body = (await response.json()) as ApiSuccessResponse<{ id: string }>;

    expect(response.status).toBe(201);
    expect(body).toEqual({ data: { id: "cat_1" } });
  });
});

describe("handleApiError() — domain AppError subclasses", () => {
  it("maps ValidationError to HTTP 400 VALIDATION_ERROR", async () => {
    const err = new ValidationError("Invalid dueDate", {
      fieldErrors: { dueDate: ["Must be within 7 days"] },
    });
    const response = handleApiError(err);
    const body = (await response.json()) as ApiErrorResponse;

    expect(err).toBeInstanceOf(AppError);
    expect(response.status).toBe(400);
    expect(body).toEqual({
      error: {
        code: "VALIDATION_ERROR",
        message: "Invalid dueDate",
        details: { fieldErrors: { dueDate: ["Must be within 7 days"] } },
      },
    });
  });

  it("maps UnauthorizedError to HTTP 401 UNAUTHORIZED", async () => {
    const response = handleApiError(new UnauthorizedError());
    const body = (await response.json()) as ApiErrorResponse;

    expect(response.status).toBe(401);
    expect(body).toEqual({
      error: {
        code: "UNAUTHORIZED",
        message: "Authentication required.",
        details: {},
      },
    });
  });

  it("maps ForbiddenError to HTTP 403 FORBIDDEN", async () => {
    const response = handleApiError(
      new ForbiddenError("Admin role required.")
    );
    const body = (await response.json()) as ApiErrorResponse;

    expect(response.status).toBe(403);
    expect(body).toEqual({
      error: {
        code: "FORBIDDEN",
        message: "Admin role required.",
        details: {},
      },
    });
  });

  it("maps NotFoundError to HTTP 404 NOT_FOUND", async () => {
    const response = handleApiError(
      new NotFoundError("Equipment not found.", { equipmentId: "eq_999" })
    );
    const body = (await response.json()) as ApiErrorResponse;

    expect(response.status).toBe(404);
    expect(body).toEqual({
      error: {
        code: "NOT_FOUND",
        message: "Equipment not found.",
        details: { equipmentId: "eq_999" },
      },
    });
  });

  it("maps ConflictError to HTTP 409 CONFLICT", async () => {
    const response = handleApiError(
      new ConflictError("Equipment is already borrowed.")
    );
    const body = (await response.json()) as ApiErrorResponse;

    expect(response.status).toBe(409);
    expect(body).toEqual({
      error: {
        code: "CONFLICT",
        message: "Equipment is already borrowed.",
        details: {},
      },
    });
  });
});

describe("handleApiError() — ZodError", () => {
  it("maps ZodError with flatten() to HTTP 400 VALIDATION_ERROR", async () => {
    const zodErr = new MockZodError([
      { path: ["name"], message: "Must be at least 2 characters" },
      { path: ["assetCode"], message: "Required" },
      { path: [], message: "At least one field must be provided" },
    ]);

    const response = handleApiError(zodErr);
    const body = (await response.json()) as ApiErrorResponse;

    expect(response.status).toBe(400);
    expect(body).toEqual({
      error: {
        code: "VALIDATION_ERROR",
        message: "Validation failed.",
        details: {
          formErrors: ["At least one field must be provided"],
          fieldErrors: {
            name: ["Must be at least 2 characters"],
            assetCode: ["Required"],
          },
        },
      },
    });
  });

  it("maps ZodError without flatten() using issues array", async () => {
    const err = Object.assign(new Error("Invalid input"), {
      name: "ZodError",
      issues: [{ path: ["dueDate"], message: "Invalid datetime" }],
    });

    const response = handleApiError(err);
    const body = (await response.json()) as ApiErrorResponse;

    expect(response.status).toBe(400);
    expect(body).toEqual({
      error: {
        code: "VALIDATION_ERROR",
        message: "Validation failed.",
        details: {
          formErrors: [],
          fieldErrors: {
            dueDate: ["Invalid datetime"],
          },
        },
      },
    });
  });
});

describe("handleApiError() — unknown and internal errors", () => {
  it("maps generic Error to HTTP 500 without leaking message or stack trace", async () => {
    const internal = new Error(
      "FATAL: password authentication failed for user neondb_owner"
    );
    const response = handleApiError(internal);
    const rawText = await response.text();
    const body = JSON.parse(rawText) as ApiErrorResponse;

    expect(response.status).toBe(500);
    expect(body).toEqual({
      error: {
        code: "INTERNAL_ERROR",
        message: "An unexpected error occurred.",
        details: {},
      },
    });
    expect(rawText).not.toContain("neondb_owner");
    expect(rawText).not.toContain("password");
    expect(rawText).not.toContain("stack");
  });

  it("maps raw Prisma-like errors to HTTP 500 without leaking database internals", async () => {
    const prismaError = Object.assign(
      new Error("Unique constraint failed on the fields: (`assetCode`)"),
      {
        name: "PrismaClientKnownRequestError",
        code: "P2002",
        meta: { target: ["assetCode"] },
      }
    );

    const response = handleApiError(prismaError);
    const rawText = await response.text();
    const body = JSON.parse(rawText) as ApiErrorResponse;

    expect(response.status).toBe(500);
    expect(body).toEqual({
      error: {
        code: "INTERNAL_ERROR",
        message: "An unexpected error occurred.",
        details: {},
      },
    });
    expect(rawText).not.toContain("P2002");
    expect(rawText).not.toContain("assetCode");
  });

  it("maps non-Error thrown values safely to HTTP 500", async () => {
    const response = handleApiError("unexpected string failure");
    const body = (await response.json()) as ApiErrorResponse;

    expect(response.status).toBe(500);
    expect(body).toEqual({
      error: {
        code: "INTERNAL_ERROR",
        message: "An unexpected error occurred.",
        details: {},
      },
    });
  });
});

describe("handleApiError() — integration with requireUser() and requireRole()", () => {
  it("maps unauthenticated requireUser() error to HTTP 401 and instanceof AppError", async () => {
    const { requireUser } = createAuthHelpers({
      getClerkUserId: async () => null,
      findUserByClerkId: async () => null,
    });

    let caught: unknown;
    try {
      await requireUser();
    } catch (error: unknown) {
      caught = error;
    }

    expect(caught).toBeInstanceOf(AppError);
    expect(caught).toBeInstanceOf(UnauthorizedError);

    const response = handleApiError(caught);
    const body = (await response.json()) as ApiErrorResponse;

    expect(response.status).toBe(401);
    expect(body.error.code).toBe("UNAUTHORIZED");
  });

  it("maps deactivated requireUser() error to HTTP 403 and instanceof AppError", async () => {
    const inactive = makeUser({ isActive: false });
    const { requireUser } = createAuthHelpers({
      getClerkUserId: async () => inactive.clerkId,
      findUserByClerkId: async () => inactive,
    });

    let caught: unknown;
    try {
      await requireUser();
    } catch (error: unknown) {
      caught = error;
    }

    expect(caught).toBeInstanceOf(AppError);
    expect(caught).toBeInstanceOf(ForbiddenError);

    const response = handleApiError(caught);
    const body = (await response.json()) as ApiErrorResponse;

    expect(response.status).toBe(403);
    expect(body.error.code).toBe("FORBIDDEN");
    expect(body.error.message).toContain("deactivated");
  });

  it("maps insufficient requireRole() error to HTTP 403 and instanceof AppError", async () => {
    const student = makeUser({ role: "STUDENT" });
    const { requireRole } = createAuthHelpers({
      getClerkUserId: async () => student.clerkId,
      findUserByClerkId: async () => student,
    });

    let caught: unknown;
    try {
      await requireRole("LAB_ASSISTANT");
    } catch (error: unknown) {
      caught = error;
    }

    expect(caught).toBeInstanceOf(AppError);
    expect(caught).toBeInstanceOf(ForbiddenError);

    const response = handleApiError(caught);
    const body = (await response.json()) as ApiErrorResponse;

    expect(response.status).toBe(403);
    expect(body.error.code).toBe("FORBIDDEN");
  });
});
