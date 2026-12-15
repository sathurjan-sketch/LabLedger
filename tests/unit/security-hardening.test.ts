import { NextRequest } from "next/server";
import { afterEach, describe, expect, it, vi } from "vitest";
import { handleApiError } from "@/lib/api-response";
import { resolveSafePostAuthRedirect } from "@/lib/auth-redirect";
import { getValidatedAppUrl, isDemoModeEnabled } from "@/lib/env";
import { logError } from "@/lib/logger";
import {
  parseBooleanParam,
  parseIdParam,
  parseJsonBody,
  verifySameOrigin,
} from "@/lib/request";
import { updateProfileSchema } from "@/lib/validations/user.schema";
import { toPublicUser } from "@/server/services/user.service";

describe("Phase B security hardening helpers", () => {
  const originalDemoFlag = process.env.ENABLE_DEMO_MODE;

  afterEach(() => {
    vi.restoreAllMocks();
    if (originalDemoFlag === undefined) {
      delete process.env.ENABLE_DEMO_MODE;
    } else {
      process.env.ENABLE_DEMO_MODE = originalDemoFlag;
    }
  });

  it("defaults ENABLE_DEMO_MODE to false unless explicitly 'true'", () => {
    delete process.env.ENABLE_DEMO_MODE;
    expect(isDemoModeEnabled()).toBe(false);

    process.env.ENABLE_DEMO_MODE = "false";
    expect(isDemoModeEnabled()).toBe(false);

    process.env.ENABLE_DEMO_MODE = "TRUE";
    expect(isDemoModeEnabled()).toBe(false);

    process.env.ENABLE_DEMO_MODE = "true";
    expect(isDemoModeEnabled()).toBe(true);
  });

  it("blocks backslash, encoded backslash, and control-char open redirects", () => {
    expect(resolveSafePostAuthRedirect("/\\evil.com")).toBe("/dashboard");
    expect(resolveSafePostAuthRedirect("/%5cevil.com")).toBe("/dashboard");
    expect(resolveSafePostAuthRedirect("/%5Cevil.com")).toBe("/dashboard");
    expect(resolveSafePostAuthRedirect("/\tevil.com")).toBe("/dashboard");
    expect(resolveSafePostAuthRedirect("javascript:alert(1)")).toBe(
      "/dashboard"
    );
    expect(
      resolveSafePostAuthRedirect(
        "/equipment/clx123",
        "https://labledger.example"
      )
    ).toBe("/equipment/clx123");
  });

  it("rejects non-HTTP(S) schemes in getValidatedAppUrl", () => {
    expect(() => getValidatedAppUrl("javascript:alert(1)")).toThrow(
      /http or https/i
    );
    expect(() => getValidatedAppUrl("not-a-url")).toThrow(/Invalid/i);
    expect(getValidatedAppUrl("https://labledger.example///")).toBe(
      "https://labledger.example"
    );
  });

  it("validates ID params and boolean query params", () => {
    expect(parseIdParam("seed_borrow_1")).toBe("seed_borrow_1");
    expect(parseIdParam("clx1234567890abcdef")).toBe("clx1234567890abcdef");
    expect(() => parseIdParam("../admin")).toThrow(/Invalid/i);
    expect(() => parseIdParam("a".repeat(65))).toThrow(/Invalid/i);

    expect(parseBooleanParam(null, "active")).toBeUndefined();
    expect(parseBooleanParam("true", "active")).toBe(true);
    expect(parseBooleanParam("false", "active")).toBe(false);
    expect(() => parseBooleanParam("yes", "active")).toThrow(/Invalid/i);
  });

  it("rejects oversized JSON payloads and unknown strict schema keys", async () => {
    const oversized = new NextRequest("http://localhost:3000/api/users/me", {
      method: "PATCH",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ name: "A".repeat(40_000) }),
    });
    await expect(parseJsonBody(oversized, updateProfileSchema)).rejects.toThrow(
      /exceeds/i
    );

    const extraKey = new NextRequest("http://localhost:3000/api/users/me", {
      method: "PATCH",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ name: "Ada Lovelace", role: "ADMIN" }),
    });
    await expect(parseJsonBody(extraKey, updateProfileSchema)).rejects.toThrow(
      /Validation failed/i
    );
  });

  it("rejects mismatched Origin headers on mutations", () => {
    const crossOrigin = new NextRequest("http://localhost:3000/api/users/me", {
      method: "PATCH",
      headers: { origin: "https://evil.example" },
    });
    expect(() => verifySameOrigin(crossOrigin)).toThrow(/Cross-origin/i);

    const sameOrigin = new NextRequest("http://localhost:3000/api/users/me", {
      method: "PATCH",
      headers: { origin: "http://localhost:3000" },
    });
    expect(() => verifySameOrigin(sameOrigin)).not.toThrow();
  });

  it("omits clerkId when serializing PublicUser", () => {
    const now = new Date("2026-12-12T00:00:00.000Z");
    const serialized = toPublicUser({
      id: "user_1",
      clerkId: "clerk_secret_id",
      email: "student@example.edu",
      name: "Student",
      role: "STUDENT",
      isActive: true,
      createdAt: now,
      updatedAt: now,
    });
    expect("clerkId" in serialized).toBe(false);
    expect(serialized.id).toBe("user_1");
  });

  it("redacts sensitive keys in structured logs and logs unhandled 500s without leaking details", async () => {
    const errorSpy = vi.spyOn(console, "error").mockImplementation(() => {});

    logError("auth.test", {
      password: "super-secret-value",
      clerkId: "user_secret",
      nested: { authorization: "Bearer abc", safe: "ok" },
    });
    expect(errorSpy).toHaveBeenCalledTimes(1);
    const logged = errorSpy.mock.calls[0]?.[0] as string;
    expect(logged).not.toContain("super-secret-value");
    expect(logged).not.toContain("user_secret");
    expect(logged).not.toContain("Bearer abc");
    expect(logged).toContain("[REDACTED]");
    expect(logged).toContain("ok");

    const response = handleApiError(
      new Error("SELECT * FROM secret_table"),
      "req-test-123"
    );
    const body = (await response.json()) as {
      error: { code: string; message: string; requestId?: string };
    };
    expect(response.status).toBe(500);
    expect(body.error.code).toBe("INTERNAL_ERROR");
    expect(body.error.message).toBe("An unexpected error occurred.");
    expect(body.error.requestId).toBe("req-test-123");
    expect(response.headers.get("x-request-id")).toBe("req-test-123");
    expect(JSON.stringify(body)).not.toContain("secret_table");
  });
});
