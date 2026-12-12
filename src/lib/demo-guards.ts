import {
  CORE_DEMO_CATEGORY_NAMES,
  CORE_DEMO_LOCATION_NAMES,
} from "@/server/services/demo-seed-core";

export const DEMO_ACCOUNT_PROTECTED_MESSAGE =
  "Demo and primary administrator accounts cannot be modified in the public demo environment.";

export const CORE_DEMO_ASSET_PROTECTED_MESSAGE =
  "Core demo assets cannot be archived or deleted. You can still create, borrow, return, and maintain equipment.";

function normalizeEmail(email: string | null | undefined): string {
  return email?.trim().toLowerCase() ?? "";
}

/**
 * Returns true when an email belongs to one of the shared public demo accounts
 * (`@labledger.test` or Clerk `+clerk_test@` demo aliases).
 */
export function isDemoAccountEmail(email: string | null | undefined): boolean {
  const normalized = normalizeEmail(email);
  if (!normalized) {
    return false;
  }
  return (
    normalized.endsWith("@labledger.test") ||
    normalized.includes("+clerk_test@")
  );
}

/**
 * Returns true when an email belongs to a protected demo account or the
 * configured primary administrator (`INITIAL_ADMIN_EMAIL`).
 */
export function isProtectedAccountEmail(
  email: string | null | undefined,
  initialAdminEmail: string | undefined = process.env.INITIAL_ADMIN_EMAIL
): boolean {
  const normalized = normalizeEmail(email);
  if (!normalized) {
    return false;
  }
  if (isDemoAccountEmail(normalized)) {
    return true;
  }
  const normalizedInitialAdmin = normalizeEmail(initialAdminEmail);
  return (
    normalizedInitialAdmin.length > 0 && normalized === normalizedInitialAdmin
  );
}

/**
 * Returns true for core seeded laboratory equipment (`LL-*`).
 */
export function isCoreSeededAssetCode(assetCode: string): boolean {
  return assetCode.trim().toUpperCase().startsWith("LL-");
}

/**
 * Returns true for core seeded laboratory categories.
 */
export function isCoreSeededCategoryName(name: string): boolean {
  return CORE_DEMO_CATEGORY_NAMES.has(name.trim().toLowerCase());
}

/**
 * Returns true for core seeded laboratory locations.
 */
export function isCoreSeededLocationName(name: string): boolean {
  return CORE_DEMO_LOCATION_NAMES.has(name.trim().toLowerCase());
}
