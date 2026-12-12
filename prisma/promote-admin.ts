import { PrismaClient } from "@prisma/client";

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

async function main(): Promise<void> {
  loadEnvSafely();

  const prisma = new PrismaClient();
  const args = process.argv.slice(2).filter((arg) => arg !== "--");
  const firstArg = args[0]?.trim();

  try {
    if (!firstArg || firstArg === "--list") {
      const users = await prisma.user.findMany({
        select: {
          email: true,
          role: true,
          isActive: true,
          createdAt: true,
        },
        orderBy: { createdAt: "asc" },
      });

      if (users.length === 0) {
        console.log("No users found in the database yet.");
        return;
      }

      console.table(
        users.map((u) => ({
          email: u.email,
          role: u.role,
          isActive: u.isActive,
          createdAt: u.createdAt.toISOString(),
        }))
      );
      return;
    }

    const normalizedEmail = firstArg.toLowerCase();
    const promoted = await prisma.$transaction(async (tx) => {
      const existing = await tx.user.findFirst({
        where: {
          email: { equals: normalizedEmail, mode: "insensitive" },
        },
      });

      if (!existing) {
        throw new Error(
          `No user found with email "${normalizedEmail}". Sign in once first so the account is synced to PostgreSQL.`
        );
      }

      const updated = await tx.user.update({
        where: { id: existing.id },
        data: {
          role: "ADMIN",
          isActive: true,
        },
      });

      await tx.auditLog.create({
        data: {
          actorId: updated.id,
          action: "BOOTSTRAP_ADMIN",
          entityType: "User",
          entityId: updated.id,
          metadata: {
            email: updated.email,
            promotedExisting: true,
          },
        },
      });

      return updated;
    });

    console.log(
      `Promoted ${promoted.email} to ADMIN (isActive: ${String(promoted.isActive)}).`
    );
  } finally {
    await prisma.$disconnect();
  }
}

main().catch((error: unknown) => {
  const message =
    error instanceof Error ? error.message : "Failed to run admin promotion.";
  console.error(message);
  process.exitCode = 1;
});
