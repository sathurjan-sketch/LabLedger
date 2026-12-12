import type { Prisma, Role, User } from "@prisma/client";
import { db } from "@/lib/db";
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

export interface SyncClerkUserOptions {
  client?: UserSyncDbClient;
  initialAdminEmail?: string;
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

export async function syncClerkUser(
  input: SyncClerkUserInput,
  options: SyncClerkUserOptions = {}
): Promise<User> {
  const client: UserSyncDbClient = options.client ?? db;
  const normalizedEmail = normalizeEmail(input.email);
  const normalizedName = input.name.trim() || normalizedEmail;

  const existing = await client.user.findUnique({
    where: { clerkId: input.clerkId },
  });
  if (existing) {
    return existing;
  }

  const configuredAdminEmail = normalizeEmail(
    options.initialAdminEmail ?? process.env.INITIAL_ADMIN_EMAIL ?? ""
  );

  try {
    return await client.$transaction(async (tx) => {
      const existingInTx = await tx.user.findUnique({
        where: { clerkId: input.clerkId },
      });
      if (existingInTx) {
        return existingInTx;
      }

      let role: Role = "STUDENT";
      let bootstrappedAdmin = false;

      if (
        input.emailVerified !== false &&
        configuredAdminEmail.length > 0 &&
        normalizedEmail === configuredAdminEmail
      ) {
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
