import type { NextRequest } from "next/server";
import { z } from "zod";
import { handleApiError, ok } from "@/lib/api-response";
import { requireRole } from "@/lib/auth";
import { ValidationError } from "@/lib/errors";
import { listAuditLogs } from "@/server/services/audit.service";

function optionalTrimmed(max: number) {
  return z
    .string()
    .trim()
    .max(max)
    .transform((v) => (v.length === 0 ? undefined : v))
    .optional();
}

const auditLogQuerySchema = z.object({
  entityType: optionalTrimmed(60),
  action: optionalTrimmed(80),
  actorId: optionalTrimmed(60),
  search: optionalTrimmed(120),
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(100).default(25),
});

export async function GET(request: NextRequest) {
  try {
    await requireRole("ADMIN");
    const searchParams = request.nextUrl.searchParams;

    const raw = {
      entityType: searchParams.get("entityType") ?? undefined,
      action: searchParams.get("action") ?? undefined,
      actorId: searchParams.get("actorId") ?? undefined,
      search: searchParams.get("search") ?? undefined,
      page: searchParams.get("page") ?? undefined,
      pageSize: searchParams.get("pageSize") ?? undefined,
    };

    const parsed = auditLogQuerySchema.safeParse(raw);
    if (!parsed.success) {
      throw new ValidationError(
        "Invalid audit log query parameters.",
        parsed.error.flatten()
      );
    }

    const result = await listAuditLogs(parsed.data);
    return ok(result);
  } catch (error: unknown) {
    return handleApiError(error);
  }
}
