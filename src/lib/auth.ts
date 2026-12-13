import { cache } from "react";
import { unstable_cache } from "next/cache";
import { auth } from "@clerk/nextjs/server";
import type { Role, User } from "@prisma/client";
import { db } from "@/lib/db";
import { ForbiddenError, UnauthorizedError } from "@/lib/errors";
import {
  syncClerkUser,
  type SyncClerkUserInput,
} from "@/server/services/user.service";

export { ForbiddenError, UnauthorizedError };

export const ROLE_HIERARCHY: Readonly<Record<Role, number>> = {
  STUDENT: 1,
  LAB_ASSISTANT: 2,
  ADMIN: 3,
};

export function hasRequiredRole(userRole: Role, minRole: Role): boolean {
  return ROLE_HIERARCHY[userRole] >= ROLE_HIERARCHY[minRole];
}

export interface ClerkEmailAddressLike {
  readonly id: string;
  readonly emailAddress: string;
  readonly verification?: { readonly status?: string | null } | null;
}

export interface ClerkUserProfileLike {
  readonly id: string;
  readonly primaryEmailAddressId?: string | null;
  readonly emailAddresses: ReadonlyArray<ClerkEmailAddressLike>;
  readonly firstName?: string | null;
  readonly lastName?: string | null;
  readonly username?: string | null;
}

export function extractSyncInputFromClerkUser(
  clerkUser: ClerkUserProfileLike
): SyncClerkUserInput | null {
  const primary = clerkUser.emailAddresses.find(
    (entry) => entry.id === clerkUser.primaryEmailAddressId
  );
  const verifiedPrimary =
    primary && primary.verification?.status === "verified" ? primary : null;
  const verifiedFallback = clerkUser.emailAddresses.find(
    (entry) => entry.verification?.status === "verified"
  );
  const chosenEmail = verifiedPrimary ?? verifiedFallback ?? primary ?? clerkUser.emailAddresses[0];

  if (!chosenEmail?.emailAddress) {
    return null;
  }

  const fullName = [clerkUser.firstName, clerkUser.lastName]
    .filter((part): part is string => Boolean(part && part.trim()))
    .join(" ")
    .trim();

  const name =
    fullName || clerkUser.username?.trim() || chosenEmail.emailAddress;

  return {
    clerkId: clerkUser.id,
    email: chosenEmail.emailAddress,
    name,
    emailVerified: Boolean(verifiedPrimary ?? verifiedFallback),
  };
}

export interface AuthDependencies {
  getClerkUserId: () => Promise<string | null>;
  findUserByClerkId: (clerkId: string) => Promise<User | null>;
  syncMissingUser?: (clerkId: string) => Promise<User | null>;
}

export function createAuthHelpers(deps: AuthDependencies) {
  async function getCurrentUser(): Promise<User | null> {
    const clerkId = await deps.getClerkUserId();
    if (!clerkId) {
      return null;
    }

    const existing = await deps.findUserByClerkId(clerkId);
    if (existing) {
      const configuredAdminEmail = (process.env.INITIAL_ADMIN_EMAIL ?? "")
        .trim()
        .toLowerCase();
      const shouldCheckAdminBootstrap =
        existing.role !== "ADMIN" &&
        existing.isActive &&
        configuredAdminEmail.length > 0 &&
        existing.email.trim().toLowerCase() === configuredAdminEmail &&
        Boolean(deps.syncMissingUser);

      if (shouldCheckAdminBootstrap && deps.syncMissingUser) {
        return (await deps.syncMissingUser(clerkId)) ?? existing;
      }

      return existing;
    }

    if (!deps.syncMissingUser) {
      return null;
    }

    return deps.syncMissingUser(clerkId);
  }

  async function requireUser(): Promise<User> {
    const user = await getCurrentUser();
    if (!user) {
      throw new UnauthorizedError("Authentication required.");
    }

    if (!user.isActive) {
      throw new ForbiddenError("Your account has been deactivated.");
    }

    return user;
  }

  async function requireRole(minRole: Role): Promise<User> {
    const user = await requireUser();
    if (!hasRequiredRole(user.role, minRole)) {
      throw new ForbiddenError("Insufficient role permissions.");
    }

    return user;
  }

  return {
    getCurrentUser,
    requireUser,
    requireRole,
  };
}

export const USER_LOOKUP_CACHE_TAG = "user-lookup";

function hydrateCachedUser(user: User | null): User | null {
  if (!user) {
    return null;
  }
  return {
    ...user,
    createdAt:
      user.createdAt instanceof Date
        ? user.createdAt
        : new Date(user.createdAt),
    updatedAt:
      user.updatedAt instanceof Date
        ? user.updatedAt
        : new Date(user.updatedAt),
  };
}

const getCachedUserByClerkId = unstable_cache(
  async (clerkId: string): Promise<User | null> =>
    db.user.findUnique({ where: { clerkId } }),
  ["user-by-clerk-id"],
  { revalidate: 30, tags: [USER_LOOKUP_CACHE_TAG] }
);

const defaultAuthHelpers = createAuthHelpers({
  getClerkUserId: async () => {
    const { userId } = await auth();
    return userId;
  },
  findUserByClerkId: async (clerkId: string): Promise<User | null> => {
    let cachedUser: User | null;
    try {
      cachedUser = hydrateCachedUser(await getCachedUserByClerkId(clerkId));
    } catch {
      return db.user.findUnique({ where: { clerkId } });
    }

    if (!cachedUser) {
      return db.user.findUnique({ where: { clerkId } });
    }

    const configuredAdminEmail = (process.env.INITIAL_ADMIN_EMAIL ?? "")
      .trim()
      .toLowerCase();
    if (
      cachedUser.role !== "ADMIN" &&
      cachedUser.isActive &&
      configuredAdminEmail.length > 0 &&
      cachedUser.email.trim().toLowerCase() === configuredAdminEmail
    ) {
      return db.user.findUnique({ where: { clerkId } });
    }

    return cachedUser;
  },
  syncMissingUser: async (clerkId: string) => {
    const { currentUser } = await import("@clerk/nextjs/server");
    const clerkUser = await currentUser();
    if (!clerkUser || clerkUser.id !== clerkId) {
      return null;
    }

    const syncInput = extractSyncInputFromClerkUser(clerkUser);
    if (!syncInput) {
      return null;
    }

    return syncClerkUser(syncInput);
  },
});

const getCachedCurrentUser = cache(defaultAuthHelpers.getCurrentUser);

export const getCurrentUser = getCachedCurrentUser;

export async function requireUser(): Promise<User> {
  const user = await getCachedCurrentUser();
  if (!user) {
    throw new UnauthorizedError("Authentication required.");
  }

  if (!user.isActive) {
    throw new ForbiddenError("Your account has been deactivated.");
  }

  return user;
}

export async function requireRole(minRole: Role): Promise<User> {
  const user = await requireUser();
  if (!hasRequiredRole(user.role, minRole)) {
    throw new ForbiddenError("Insufficient role permissions.");
  }

  return user;
}
