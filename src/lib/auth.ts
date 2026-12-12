import { auth } from "@clerk/nextjs/server";
import type { Role, User } from "@prisma/client";
import { db } from "@/lib/db";

export const ROLE_HIERARCHY: Readonly<Record<Role, number>> = {
  STUDENT: 1,
  LAB_ASSISTANT: 2,
  ADMIN: 3,
};

export class UnauthorizedError extends Error {
  readonly statusCode = 401;
  readonly code = "UNAUTHORIZED";

  constructor(message = "Authentication required.") {
    super(message);
    this.name = "UnauthorizedError";
  }
}

export class ForbiddenError extends Error {
  readonly statusCode = 403;
  readonly code = "FORBIDDEN";

  constructor(message = "You do not have permission to perform this action.") {
    super(message);
    this.name = "ForbiddenError";
  }
}

export function hasRequiredRole(userRole: Role, minRole: Role): boolean {
  return ROLE_HIERARCHY[userRole] >= ROLE_HIERARCHY[minRole];
}

export interface AuthDependencies {
  getClerkUserId: () => Promise<string | null>;
  findUserByClerkId: (clerkId: string) => Promise<User | null>;
}

export function createAuthHelpers(deps: AuthDependencies) {
  async function getCurrentUser(): Promise<User | null> {
    const clerkId = await deps.getClerkUserId();
    if (!clerkId) {
      return null;
    }

    return deps.findUserByClerkId(clerkId);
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

const defaultAuthHelpers = createAuthHelpers({
  getClerkUserId: async () => {
    const { userId } = await auth();
    return userId;
  },
  findUserByClerkId: (clerkId: string) =>
    db.user.findUnique({ where: { clerkId } }),
});

export const getCurrentUser = defaultAuthHelpers.getCurrentUser;
export const requireUser = defaultAuthHelpers.requireUser;
export const requireRole = defaultAuthHelpers.requireRole;
