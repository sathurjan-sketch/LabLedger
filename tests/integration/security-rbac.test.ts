import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { handleApiError, type ApiErrorResponse } from "@/lib/api-response";

const ROOT = process.cwd();
const API_DIR = path.join(ROOT, "src", "app", "api");
const DASHBOARD_DIR = path.join(ROOT, "src", "app", "(dashboard)");
const SRC_DIR = path.join(ROOT, "src");

function collectFiles(dir: string, filenameFilter: (name: string) => boolean): string[] {
  const results: string[] = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const fullPath = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      results.push(...collectFiles(fullPath, filenameFilter));
    } else if (filenameFilter(entry.name)) {
      results.push(fullPath);
    }
  }
  return results;
}

function toPosixRelative(filePath: string): string {
  return path.relative(ROOT, filePath).split(path.sep).join("/");
}

describe("Security & RBAC static and runtime audit (T-042)", () => {
  it("enforces authentication (requireUser/requireRole) and handleApiError on every non-public API route", () => {
    const routeFiles = collectFiles(API_DIR, (name) => name === "route.ts");
    expect(routeFiles.length).toBeGreaterThanOrEqual(20);

    for (const filePath of routeFiles) {
      const rel = toPosixRelative(filePath);
      const source = fs.readFileSync(filePath, "utf8");

      if (rel === "src/app/api/health/route.ts") {
        continue;
      }

      expect(
        /requireUser\(|requireRole\(/.test(source),
        `${rel} must call requireUser() or requireRole()`
      ).toBe(true);

      expect(
        /handleApiError\(/.test(source),
        `${rel} must wrap errors in handleApiError()`
      ).toBe(true);
    }
  });

  it("validates every request body with Zod safeParse in mutating API routes that parse JSON", () => {
    const routeFiles = collectFiles(API_DIR, (name) => name === "route.ts");

    for (const filePath of routeFiles) {
      const rel = toPosixRelative(filePath);
      const source = fs.readFileSync(filePath, "utf8");

      if (/request\.json\(/.test(source)) {
        expect(
          /\.safeParse\(/.test(source),
          `${rel} parses JSON body and must validate with Zod safeParse()`
        ).toBe(true);
      }
    }
  });

  it("enforces exact ADMIN-only and LAB_ASSISTANT+ role gates on privileged API routes", () => {
    const adminOnlyRoutes = [
      "src/app/api/users/route.ts",
      "src/app/api/users/[id]/route.ts",
      "src/app/api/categories/[id]/route.ts",
      "src/app/api/locations/[id]/route.ts",
      "src/app/api/equipment/[id]/archive/route.ts",
      "src/app/api/audit-logs/route.ts",
      "src/app/api/reports/audit-logs/route.ts",
      "src/app/api/demo/reset/route.ts",
    ];

    for (const rel of adminOnlyRoutes) {
      const source = fs.readFileSync(path.join(ROOT, rel), "utf8");
      expect(
        source.includes('requireRole("ADMIN")'),
        `${rel} must enforce requireRole("ADMIN")`
      ).toBe(true);
    }

    const staffOnlyRoutes = [
      "src/app/api/borrowings/[id]/approve/route.ts",
      "src/app/api/borrowings/[id]/reject/route.ts",
      "src/app/api/borrowings/[id]/issue/route.ts",
      "src/app/api/borrowings/[id]/return/route.ts",
      "src/app/api/damage-reports/[id]/verify/route.ts",
      "src/app/api/damage-reports/[id]/resolve/route.ts",
      "src/app/api/reports/inventory/route.ts",
      "src/app/api/reports/borrowings/route.ts",
    ];

    for (const rel of staffOnlyRoutes) {
      const source = fs.readFileSync(path.join(ROOT, rel), "utf8");
      expect(
        source.includes('requireRole("LAB_ASSISTANT")'),
        `${rel} must enforce requireRole("LAB_ASSISTANT")`
      ).toBe(true);
    }
  });

  it("enforces server-side auth on every protected dashboard page", () => {
    const pageFiles = collectFiles(DASHBOARD_DIR, (name) => name === "page.tsx");
    expect(pageFiles.length).toBeGreaterThanOrEqual(8);

    for (const filePath of pageFiles) {
      const rel = toPosixRelative(filePath);
      const source = fs.readFileSync(filePath, "utf8");

      expect(
        /requireUser\(|requireRole\(/.test(source),
        `${rel} must enforce requireUser() or requireRole()`
      ).toBe(true);

      if (rel.includes("/admin/")) {
        expect(
          source.includes('requireRole("ADMIN")'),
          `${rel} must enforce requireRole("ADMIN")`
        ).toBe(true);
      }
    }
  });

  it("never references server-only secrets inside client components", () => {
    const tsFiles = collectFiles(
      SRC_DIR,
      (name) => name.endsWith(".ts") || name.endsWith(".tsx")
    );
    const forbiddenClientSecrets = [
      "DATABASE_URL",
      "CLERK_SECRET_KEY",
      "INITIAL_ADMIN_EMAIL",
    ];

    for (const filePath of tsFiles) {
      const source = fs.readFileSync(filePath, "utf8");
      if (!source.startsWith('"use client"') && !source.startsWith("'use client'")) {
        continue;
      }

      const rel = toPosixRelative(filePath);
      for (const secret of forbiddenClientSecrets) {
        expect(
          source.includes(secret),
          `Client component ${rel} must not reference ${secret}`
        ).toBe(false);
      }
    }
  });

  it("sanitizes raw Prisma/database errors without leaking internal connection details", async () => {
    const rawDbError = new Error(
      'Invalid `prisma.user.findUnique()` invocation: Can\'t reach database server at `ep-secret.neon.tech:5432`'
    );
    const response = handleApiError(rawDbError);
    const body = (await response.json()) as ApiErrorResponse;

    expect(response.status).toBe(500);
    expect(body.error.code).toBe("INTERNAL_ERROR");
    expect(body.error.message).toBe("An unexpected error occurred.");
    expect(JSON.stringify(body)).not.toContain("neon.tech");
    expect(JSON.stringify(body)).not.toContain("prisma");
  });

  it("provides custom 404, dashboard error, root global-error, and loading boundaries without leaking error stacks", () => {
    const boundaryFiles = [
      "src/app/not-found.tsx",
      "src/app/global-error.tsx",
      "src/app/(dashboard)/error.tsx",
      "src/app/(dashboard)/loading.tsx",
    ];

    for (const rel of boundaryFiles) {
      const fullPath = path.join(ROOT, rel);
      expect(fs.existsSync(fullPath), `${rel} must exist`).toBe(true);
      const source = fs.readFileSync(fullPath, "utf8");
      expect(
        source.includes("error.stack"),
        `${rel} must never render raw error.stack`
      ).toBe(false);
    }
  });
});
