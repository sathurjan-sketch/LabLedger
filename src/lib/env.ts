import { z } from "zod";

const serverEnvSchema = z.object({
  NODE_ENV: z
    .enum(["development", "test", "production"])
    .default("development"),
  DATABASE_URL: z.string().min(1).optional(),
  INITIAL_ADMIN_EMAIL: z.string().trim().email().optional().or(z.literal("")),
  ENABLE_DEMO_MODE: z.enum(["true", "false"]).default("false"),
  LOG_LEVEL: z.enum(["debug", "info", "warn", "error"]).default("info"),
  MAX_EXPORT_ROWS: z.coerce.number().int().min(100).max(50000).default(10000),
});

export type ServerEnv = z.infer<typeof serverEnvSchema>;

/**
 * Returns a validated snapshot of server environment variables.
 * Uses lazy reads so tests and build-time module imports stay isolated.
 */
export function getServerEnv(): ServerEnv {
  const parsed = serverEnvSchema.safeParse({
    NODE_ENV: process.env.NODE_ENV,
    DATABASE_URL: process.env.DATABASE_URL,
    INITIAL_ADMIN_EMAIL: process.env.INITIAL_ADMIN_EMAIL,
    ENABLE_DEMO_MODE: process.env.ENABLE_DEMO_MODE ?? "false",
    LOG_LEVEL: process.env.LOG_LEVEL ?? "info",
    MAX_EXPORT_ROWS: process.env.MAX_EXPORT_ROWS ?? 10000,
  });

  if (!parsed.success) {
    throw new Error(
      `Invalid server environment configuration: ${JSON.stringify(
        parsed.error.flatten().fieldErrors
      )}`
    );
  }

  return parsed.data;
}

/**
 * Strictly opt-in demo mode gate (default false).
 * Controls DemoCredentialsPanel, Navbar Reset Demo UI, and POST /api/demo/reset.
 */
export function isDemoModeEnabled(): boolean {
  return process.env.ENABLE_DEMO_MODE === "true";
}

const DEFAULT_APP_URL = "http://localhost:3000";

/**
 * Validates and normalizes the public application base URL used for QR codes and origin checks.
 * Rejects non-HTTP(S) schemes (e.g., javascript:, data:, file:).
 */
export function getValidatedAppUrl(rawOverride?: string): string {
  const candidate = (
    rawOverride ??
    process.env.NEXT_PUBLIC_APP_URL ??
    DEFAULT_APP_URL
  ).trim();

  if (!candidate) {
    return DEFAULT_APP_URL;
  }

  let parsed: URL;
  try {
    parsed = new URL(candidate);
  } catch {
    throw new Error("Invalid NEXT_PUBLIC_APP_URL configuration.");
  }

  if (parsed.protocol !== "https:" && parsed.protocol !== "http:") {
    throw new Error("NEXT_PUBLIC_APP_URL must use http or https.");
  }

  return parsed.toString().replace(/\/+$/, "");
}
