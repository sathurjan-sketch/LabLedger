import path from "node:path";
import { pathToFileURL } from "node:url";
import { PrismaClient } from "@prisma/client";
import type {
  DemoAccountKey,
  DemoAccountSpec,
} from "../src/server/services/demo-seed-core";
import type * as DemoSeedCoreModule from "../src/server/services/demo-seed-core";

function loadEnvSafely(): void {
  const loadEnvFile = (
    process as NodeJS.Process & { loadEnvFile?: (path?: string) => void }
  ).loadEnvFile;

  if (typeof loadEnvFile !== "function") {
    return;
  }

  for (const filename of [".env.local", ".env"]) {
    try {
      loadEnvFile(filename);
    } catch {
      // Ignore missing env files
    }
  }
}

interface ClerkUserRecord {
  readonly id: string;
}

interface ClerkErrorPayload {
  readonly errors?: ReadonlyArray<{
    readonly code?: string;
    readonly message?: string;
    readonly long_message?: string;
  }>;
}

function formatClerkError(status: number, payload: unknown): string {
  if (typeof payload === "object" && payload !== null && "errors" in payload) {
    const errors = (payload as ClerkErrorPayload).errors;
    if (Array.isArray(errors) && errors.length > 0) {
      const details = errors
        .map((e) => e.long_message || e.message || e.code || "unknown error")
        .join("; ");
      return `Clerk API HTTP ${status}: ${details}`;
    }
  }
  return `Clerk API HTTP ${status}`;
}

function resolveDemoPassword(account: DemoAccountSpec): string {
  const envMap: Readonly<Record<DemoAccountKey, string | undefined>> = {
    admin: process.env.DEMO_ADMIN_PASSWORD,
    assistant: process.env.DEMO_STAFF_PASSWORD,
    student: process.env.DEMO_STUDENT_PASSWORD,
  };
  const fromEnv = envMap[account.key]?.trim();
  return fromEnv && fromEnv.length > 0 ? fromEnv : account.password;
}

async function ensureClerkDemoUser(
  account: DemoAccountSpec,
  clerkSecretKey: string | undefined
): Promise<{ clerkId: string; syncedWithClerk: boolean }> {
  const secret = clerkSecretKey?.trim();
  if (!secret || secret === "clerk_e2e_placeholder_key") {
    return { clerkId: account.fallbackClerkId, syncedWithClerk: false };
  }

  const headers: Record<string, string> = {
    Authorization: `Bearer ${secret}`,
    "Content-Type": "application/json",
  };

  const lookupUrl = `https://api.clerk.com/v1/users?email_address=${encodeURIComponent(
    account.email
  )}`;
  const password = resolveDemoPassword(account);
  const lookupResponse = await fetch(lookupUrl, {
    method: "GET",
    headers,
    signal: AbortSignal.timeout(15_000),
  });

  if (!lookupResponse.ok) {
    const errBody: unknown = await lookupResponse.json().catch(() => null);
    throw new Error(
      `Failed looking up ${account.email} — ${formatClerkError(
        lookupResponse.status,
        errBody
      )}`
    );
  }

  const existingList = (await lookupResponse.json()) as ClerkUserRecord[];
  const existing = existingList[0];

  if (existing?.id) {
    const patchResponse = await fetch(
      `https://api.clerk.com/v1/users/${encodeURIComponent(existing.id)}`,
      {
        method: "PATCH",
        headers,
        body: JSON.stringify({
          first_name: account.firstName,
          last_name: account.lastName,
          password,
          skip_password_checks: true,
        }),
        signal: AbortSignal.timeout(15_000),
      }
    );

    if (!patchResponse.ok) {
      const errBody: unknown = await patchResponse.json().catch(() => null);
      throw new Error(
        `Failed updating Clerk user ${account.email} — ${formatClerkError(
          patchResponse.status,
          errBody
        )}`
      );
    }

    return { clerkId: existing.id, syncedWithClerk: true };
  }

  const createResponse = await fetch("https://api.clerk.com/v1/users", {
    method: "POST",
    headers,
    body: JSON.stringify({
      email_address: [account.email],
      password,
      first_name: account.firstName,
      last_name: account.lastName,
      skip_password_checks: true,
    }),
    signal: AbortSignal.timeout(15_000),
  });

  if (!createResponse.ok) {
    const errBody: unknown = await createResponse.json().catch(() => null);
    throw new Error(
      `Failed creating Clerk user ${account.email} — ${formatClerkError(
        createResponse.status,
        errBody
      )}`
    );
  }

  const created = (await createResponse.json()) as ClerkUserRecord;
  return { clerkId: created.id, syncedWithClerk: true };
}

async function main(): Promise<void> {
  loadEnvSafely();

  const coreModuleUrl = pathToFileURL(
    path.resolve(process.cwd(), "src/server/services/demo-seed-core.ts")
  ).href;
  const { DEMO_ACCOUNTS, seedDemoDataset } = (await import(
    coreModuleUrl
  )) as typeof DemoSeedCoreModule;

  const prisma = new PrismaClient();
  const clerkSecretKey = process.env.CLERK_SECRET_KEY;

  try {
    // Step A — Sync verified Clerk demo accounts via Clerk Backend API
    const clerkIdsByKey: Partial<Record<DemoAccountKey, string>> = {};
    let clerkSyncedCount = 0;

    for (const account of DEMO_ACCOUNTS) {
      const { clerkId, syncedWithClerk } = await ensureClerkDemoUser(
        account,
        clerkSecretKey
      );
      if (syncedWithClerk) {
        clerkSyncedCount += 1;
      }
      clerkIdsByKey[account.key] = clerkId;
    }

    // Step B — Seed/reset all PostgreSQL demo records via shared idempotent helper
    await seedDemoDataset(prisma, { clerkIdsByKey });

    const [
      userCount,
      categoryCount,
      locationCount,
      equipmentCount,
      borrowCount,
      damageCount,
      auditCount,
    ] = await Promise.all([
      prisma.user.count(),
      prisma.category.count(),
      prisma.location.count(),
      prisma.equipment.count(),
      prisma.borrowRequest.count(),
      prisma.damageReport.count(),
      prisma.auditLog.count(),
    ]);

    console.log(
      `Seed completed cleanly (Clerk demo accounts synced: ${clerkSyncedCount}/${DEMO_ACCOUNTS.length}).`
    );
    console.table({
      User: userCount,
      Category: categoryCount,
      Location: locationCount,
      Equipment: equipmentCount,
      BorrowRequest: borrowCount,
      DamageReport: damageCount,
      AuditLog: auditCount,
    });
  } finally {
    await prisma.$disconnect();
  }
}

main().catch((error: unknown) => {
  const message =
    error instanceof Error ? error.message : "Failed to seed database.";
  console.error(message);
  process.exitCode = 1;
});
