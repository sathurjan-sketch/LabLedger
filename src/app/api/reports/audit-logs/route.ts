import type { NextRequest } from "next/server";
import { z } from "zod";
import { handleApiError } from "@/lib/api-response";
import { requireRole } from "@/lib/auth";
import { ValidationError } from "@/lib/errors";
import { generateAuditLogsCsv } from "@/server/services/report.service";

function optionalTrimmed(max: number) {
  return z
    .string()
    .trim()
    .max(max)
    .transform((value) => (value.length === 0 ? undefined : value))
    .optional();
}

const auditLogsExportQuerySchema = z.object({
  entityType: optionalTrimmed(60),
  action: optionalTrimmed(80),
  actorId: optionalTrimmed(60),
  search: optionalTrimmed(120),
});

export async function GET(request: NextRequest) {
  try {
    await requireRole("ADMIN");
    const searchParams = request.nextUrl.searchParams;

    const parsed = auditLogsExportQuerySchema.safeParse({
      entityType: searchParams.get("entityType") ?? undefined,
      action: searchParams.get("action") ?? undefined,
      actorId: searchParams.get("actorId") ?? undefined,
      search: searchParams.get("search") ?? undefined,
    });

    if (!parsed.success) {
      throw new ValidationError(
        "Invalid audit log export query parameters.",
        parsed.error.flatten()
      );
    }

    const csv = await generateAuditLogsCsv(parsed.data);

    return new Response(csv, {
      status: 200,
      headers: {
        "Content-Type": "text/csv; charset=utf-8",
        "Content-Disposition": 'attachment; filename="labledger-audit-logs.csv"',
        "Cache-Control": "no-store",
      },
    });
  } catch (error: unknown) {
    return handleApiError(error);
  }
}
