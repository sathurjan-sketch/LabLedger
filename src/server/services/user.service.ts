import type { Prisma, Role, User } from "@prisma/client";
import { db } from "@/lib/db";
import {
  DEMO_ACCOUNT_PROTECTED_MESSAGE,
  isDemoAccountEmail,
  isProtectedAccountEmail,
} from "@/lib/demo-guards";
import { ForbiddenError, NotFoundError } from "@/lib/errors";
import { isUniqueConstraintError } from "@/lib/prisma-errors";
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
  Partial<Pick<Prisma.TransactionClient, "$queryRaw">> &
  AuditDbClient;

async function acquireAdminBootstrapLock(
  tx: UserSyncTransactionClient
): Promise<void> {
  if (typeof tx.$queryRaw === "function") {
    await tx.$queryRaw`SELECT pg_advisory_xact_lock(hashtext('labledger_bootstrap_admin'))`;
  }
}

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

export type PublicUser = Omit<User, "clerkId">;

export const PUBLIC_USER_SELECT = {
  id: true,
  email: true,
  name: true,
  role: true,
  isActive: true,
  createdAt: true,
  updatedAt: true,
} as const satisfies Prisma.UserSelect;

export function toPublicUser(user: User | PublicUser): PublicUser {
  return {
    id: user.id,
    email: user.email,
    name: user.name,
    role: user.role,
    isActive: user.isActive,
    createdAt: user.createdAt,
    updatedAt: user.updatedAt,
  };
}

export interface ListUsersFilters {
  search?: string;
  role?: Role;
  isActive?: boolean;
  page?: number;
  pageSize?: number;
}

function normalizeEmail(email: string): string {
  return email.trim().toLowerCase();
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
        await acquireAdminBootstrapLock(tx);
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
        await acquireAdminBootstrapLock(tx);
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

  return promoted;
}

export async function updateOwnProfile(
  actorId: string,
  input: UpdateProfileInput,
  client: Pick<UserServiceDbClient, "$transaction"> = db
): Promise<PublicUser> {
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

  return toPublicUser(updated);
}

const DEFAULT_USERS_PAGE_SIZE = 100;
const MAX_USERS_PAGE_SIZE = 100;

export async function listUsers(
  filters: ListUsersFilters = {},
  client: Pick<UserServiceDbClient, "user"> = db
): Promise<PublicUser[]> {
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

  const page = Math.max(1, Math.trunc(filters.page ?? 1));
  const pageSize = Math.min(
    MAX_USERS_PAGE_SIZE,
    Math.max(1, Math.trunc(filters.pageSize ?? DEFAULT_USERS_PAGE_SIZE))
  );

  const users = await client.user.findMany({
    where,
    select: PUBLIC_USER_SELECT,
    orderBy: { createdAt: "desc" },
    skip: (page - 1) * pageSize,
    take: pageSize,
  });

  return users.map(toPublicUser);
}

export async function updateUserByAdmin(
  actorId: string,
  targetUserId: string,
  input: UpdateUserAdminInput,
  client: Pick<UserServiceDbClient, "$transaction"> = db
): Promise<PublicUser> {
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

  return toPublicUser(updated);
}
