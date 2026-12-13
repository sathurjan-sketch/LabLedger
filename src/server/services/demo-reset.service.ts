import { revalidateTag } from "next/cache";
import { db } from "@/lib/db";
import {
  seedDemoDataset,
  type DemoAccountKey,
  type DemoResetDbClient,
  type DemoResetResult,
} from "@/server/services/demo-seed-core";

export {
  CORE_DEMO_ASSET_CODES,
  CORE_DEMO_CATEGORY_NAMES,
  CORE_DEMO_LOCATION_NAMES,
  DEMO_ACCOUNTS,
  DEMO_CATEGORIES,
  DEMO_EQUIPMENT_UNITS,
  DEMO_LOCATIONS,
  seedDemoDataset,
  type DemoAccountKey,
  type DemoAccountSpec,
  type DemoCategorySpec,
  type DemoLocationSpec,
  type DemoResetDbClient,
  type DemoResetResult,
  type EquipmentSeedSpec,
  type SeedDemoDatasetOptions,
} from "@/server/services/demo-seed-core";

export interface ResetDemoDatabaseOptions {
  readonly client?: DemoResetDbClient;
  readonly clerkIdsByKey?: Partial<Record<DemoAccountKey, string>>;
  readonly nowMs?: number;
}

/**
 * Idempotently restores the PostgreSQL demo dataset (demo user roles/active flags,
 * categories, locations, 10 `LL-*` equipment units, deterministic `seed_borrow_*`
 * and `seed_damage_*` records, and baseline audit logs) without calling external
 * Clerk network APIs. When `actorId` is provided, records a `RESET_DEMO_DATA`
 * audit log entry.
 */
export async function resetDemoDatabase(
  actorId?: string,
  options: ResetDemoDatabaseOptions = {}
): Promise<DemoResetResult> {
  const client: DemoResetDbClient = options.client ?? db;
  const result = await seedDemoDataset(client, {
    actorId,
    clerkIdsByKey: options.clerkIdsByKey,
    nowMs: options.nowMs,
  });

  try {
    revalidateTag("user-lookup");
    revalidateTag("sidebar-counts");
    revalidateTag("taxonomy");
  } catch {
    // Ignore outside Next.js request/cache context (e.g. Vitest or CLI scripts)
  }

  return result;
}
