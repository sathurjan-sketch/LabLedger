import { revalidateTag } from "next/cache";
import type { Prisma, Role, User } from "@prisma/client";
import { db } from "@/lib/db";
import {
  DEMO_ACCOUNT_PROTECTED_MESSAGE,
  isDemoAccountEmail,
  isProtectedAccountEmail,
} from "@/lib/demo-guards";
import { ForbiddenError, NotFoundError } from "@/lib/errors";
import type {
  UpdateProfileInput,
  UpdateUserAdminInput,
} from "@/lib/validations/user.schema";
import {
  recordAuditLog,
  type AuditDbClient,
} from "@/server/services/audit.service";

export interface SyncClerkUserInput {
  clerkId: string;
  email: string;
  name: string;
  emailVerified?: boolean;
}

export type UserSyncTransactionClient = Pick<
  Prisma.TransactionClient,
  "user"
> &
  AuditDbClient;

export interface UserSyncDbClient {
  user: Pick<Prisma.TransactionClient["user"], "findUnique">;
  $transaction: <T>(
    callback: (tx: UserSyncTransactionClient) => Promise<T>
  ) => Promise<T>;
}

export interface UserServiceDbClient {
  user: Pick<Prisma.TransactionClient["user"], "findUnique" | "findMany">;
  $transaction: <T>(
    callback: (tx: UserSyncTransactionClient) => Promise<T>
  ) => Promise<T>;
}

export interface SyncClerkUserOptions {
  client?: UserSyncDbClient;
  initialAdminEmail?: string;
}

export interface ListUsersFilters {
  search?: string;
  role?: Role;
  isActive?: boolean;
}

function isUniqueConstraintError(error: unknown): boolean {
  if (typeof error !== "object" || error === null) {
    return false;
  }
  const candidate = error as Record<string, unknown>;
  return candidate.code === "P2002";
}

function normalizeEmail(email: string): string {
  return email.trim().toLowerCase();
}

function invalidateUserLookupCache(): void {
  try {
    revalidateTag("user-lookup");
  } catch {
    // Ignore outside Next.js request/cache context (e.g. Vitest or CLI scripts)
  }
}

export async function syncClerkUser(
  input: SyncClerkUserInput,
  options: SyncClerkUserOptions = {}
): Promise<User> {
  const client: UserSyncDbClient = options.client ?? db;
  const normalizedEmail = normalizeEmail(input.email);
  const normalizedName = input.name.trim() || normalizedEmail;
  const configuredAdminEmail = normalizeEmail(
    options.initialAdminEmail ?? process.env.INITIAL_ADMIN_EMAIL ?? ""
  );
  const matchesInitialAdmin =
    input.emailVerified !== false &&
    configuredAdminEmail.length > 0 &&
    normalizedEmail === configuredAdminEmail;

  const existing = await client.user.findUnique({
    where: { clerkId: input.clerkId },
  });
  if (existing) {
    if (
      existing.role !== "ADMIN" &&
      existing.isActive &&
      matchesInitialAdmin
    ) {
      const result = await client.$transaction(async (tx) => {
        const current = await tx.user.findUnique({
          where: { id: existing.id },
        });
        if (!current || current.role === "ADMIN" || !current.isActive) {
          return current ?? existing;
        }

        const existingAdminCount = await tx.user.count({
          where: { role: "ADMIN" },
        });
        if (existingAdminCount > 0) {
          return current;
        }

        const promotedUser = await tx.user.update({
          where: { id: current.id },
          data: { role: "ADMIN" },
        });

        await recordAuditLog(tx, {
          actorId: promotedUser.id,
          action: "BOOTSTRAP_ADMIN",
          entityType: "User",
          entityId: promotedUser.id,
          metadata: {
            email: promotedUser.email,
            promotedExisting: true,
          },
        });

        return promotedUser;
      });

      if (result.role !== existing.role) {
        invalidateUserLookupCache();
      }
      return result;
    }

    return existing;
  }

  try {
    const syncedUser = await client.$transaction(async (tx) => {
      const existingInTx = await tx.user.findUnique({
        where: { clerkId: input.clerkId },
      });
      if (existingInTx) {
        if (
          existingInTx.role !== "ADMIN" &&
          existingInTx.isActive &&
          matchesInitialAdmin
        ) {
          const existingAdminCount = await tx.user.count({
            where: { role: "ADMIN" },
          });
          if (existingAdminCount === 0) {
            const promotedUser = await tx.user.update({
              where: { id: existingInTx.id },
              data: { role: "ADMIN" },
            });

            await recordAuditLog(tx, {
              actorId: promotedUser.id,
              action: "BOOTSTRAP_ADMIN",
              entityType: "User",
              entityId: promotedUser.id,
              metadata: {
                email: promotedUser.email,
                promotedExisting: true,
              },
            });

            return promotedUser;
          }
        }
        return existingInTx;
      }

      let role: Role = "STUDENT";
      let bootstrappedAdmin = false;

      if (matchesInitialAdmin) {
        const existingAdminCount = await tx.user.count({
          where: { role: "ADMIN" },
        });
        if (existingAdminCount === 0) {
          role = "ADMIN";
          bootstrappedAdmin = true;
        }
      }

      const createdUser = await tx.user.create({
        data: {
          clerkId: input.clerkId,
          email: normalizedEmail,
          name: normalizedName,
          role,
          isActive: true,
        },
      });

      if (bootstrappedAdmin) {
        await recordAuditLog(tx, {
          actorId: createdUser.id,
          action: "BOOTSTRAP_ADMIN",
          entityType: "User",
          entityId: createdUser.id,
          metadata: {
            email: createdUser.email,
          },
        });
      }

      return createdUser;
    });

    invalidateUserLookupCache();
    return syncedUser;
  } catch (error: unknown) {
    if (isUniqueConstraintError(error)) {
      const racedUser = await client.user.findUnique({
        where: { clerkId: input.clerkId },
      });
      if (racedUser) {
        return racedUser;
      }
    }
    throw error;
  }
}

export async function promoteUserToAdminByEmail(
  email: string,
  client: Pick<UserServiceDbClient, "$transaction"> = db
): Promise<User> {
  const normalizedTarget = normalizeEmail(email);

  const promoted = await client.$transaction(async (tx) => {
    const existing = await tx.user.findFirst({
      where: {
        email: { equals: normalizedTarget, mode: "insensitive" },
      },
    });
    if (!existing) {
      throw new NotFoundError(
        `No user found with email "${normalizedTarget}". Sign in once first so the account is synced.`
      );
    }

    const promotedUser = await tx.user.update({
      where: { id: existing.id },
      data: {
        role: "ADMIN",
        isActive: true,
      },
    });

    await recordAuditLog(tx, {
      actorId: promotedUser.id,
      action: "BOOTSTRAP_ADMIN",
      entityType: "User",
      entityId: promotedUser.id,
      metadata: {
        email: promotedUser.email,
        promotedExisting: true,
      },
    });

    return promotedUser;
  });

  invalidateUserLookupCache();
  return promoted;
}

export async function updateOwnProfile(
  actorId: string,
  input: UpdateProfileInput,
  client: Pick<UserServiceDbClient, "$transaction"> = db
): Promise<User> {
  const trimmedName = input.name.trim();

  const updated = await client.$transaction(async (tx) => {
    const existing = await tx.user.findUnique({
      where: { id: actorId },
    });
    if (!existing) {
      throw new NotFoundError("User not found.");
    }

    if (
      isDemoAccountEmail(existing.email) &&
      isProtectedAccountEmail(existing.email)
    ) {
      throw new ForbiddenError(DEMO_ACCOUNT_PROTECTED_MESSAGE);
    }

    const updatedUser = await tx.user.update({
      where: { id: actorId },
      data: { name: trimmedName },
    });

    await recordAuditLog(tx, {
      actorId,
      action: "UPDATE_PROFILE",
      entityType: "User",
      entityId: actorId,
      metadata: {
        name: updatedUser.name,
      },
    });

    return updatedUser;
  });

  invalidateUserLookupCache();
  return updated;
}

export async function listUsers(
  filters: ListUsersFilters = {},
  client: Pick<UserServiceDbClient, "user"> = db
): Promise<User[]> {
  const where: Prisma.UserWhereInput = {};
  const trimmedSearch = filters.search?.trim();

  if (trimmedSearch) {
    where.OR = [
      { name: { contains: trimmedSearch, mode: "insensitive" } },
      { email: { contains: trimmedSearch, mode: "insensitive" } },
    ];
  }

  if (filters.role !== undefined) {
    where.role = filters.role;
  }

  if (filters.isActive !== undefined) {
    where.isActive = filters.isActive;
  }

  return client.user.findMany({
    where,
    orderBy: { createdAt: "desc" },
  });
}

export async function updateUserByAdmin(
  actorId: string,
  targetUserId: string,
  input: UpdateUserAdminInput,
  client: Pick<UserServiceDbClient, "$transaction"> = db
): Promise<User> {
  if (actorId === targetUserId) {
    throw new ForbiddenError(
      "Administrators cannot modify their own role or account status."
    );
  }

  const updated = await client.$transaction(async (tx) => {
    const [existing, actor] = await Promise.all([
      tx.user.findUnique({
        where: { id: targetUserId },
      }),
      tx.user.findUnique({
        where: { id: actorId },
      }),
    ]);
    if (!existing) {
      throw new NotFoundError("User not found.");
    }

    if (
      actor &&
      isDemoAccountEmail(actor.email) &&
      isProtectedAccountEmail(existing.email)
    ) {
      throw new ForbiddenError(DEMO_ACCOUNT_PROTECTED_MESSAGE);
    }

    const data: Prisma.UserUpdateInput = {
      ...(input.role !== undefined ? { role: input.role } : {}),
      ...(input.isActive !== undefined ? { isActive: input.isActive } : {}),
    };

    const updatedUser = await tx.user.update({
      where: { id: targetUserId },
      data,
    });

    await recordAuditLog(tx, {
      actorId,
      action: "UPDATE_USER_ADMIN",
      entityType: "User",
      entityId: targetUserId,
      metadata: {
        previousRole: existing.role,
        newRole: updatedUser.role,
        previousIsActive: existing.isActive,
        newIsActive: updatedUser.isActive,
      },
    });

    return updatedUser;
  });

  invalidateUserLookupCache();
  return updated;
}
