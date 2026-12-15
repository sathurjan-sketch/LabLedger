import type { NextRequest } from "next/server";
import { handleApiError, ok } from "@/lib/api-response";
import { requireRole } from "@/lib/auth";
import { parseIdParam, parseJsonBody } from "@/lib/request";
import { resolveDamageReportSchema } from "@/lib/validations/maintenance.schema";
import { resolveDamageReport } from "@/server/services/maintenance.service";

interface RouteContext {
  params: Promise<{ id: string }>;
}

async function handleResolve(request: NextRequest, context: RouteContext) {
  try {
    const staff = await requireRole("LAB_ASSISTANT");
    const { id: rawId } = await context.params;
    const id = parseIdParam(rawId, "damage report ID");
    const input = await parseJsonBody(request, resolveDamageReportSchema);

    const updated = await resolveDamageReport(staff.id, id, input);
    return ok(updated);
  } catch (error: unknown) {
    return handleApiError(error);
  }
}

export const PATCH = handleResolve;
export const POST = handleResolve;
