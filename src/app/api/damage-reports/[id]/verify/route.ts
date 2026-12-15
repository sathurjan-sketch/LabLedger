import type { NextRequest } from "next/server";
import { handleApiError, ok } from "@/lib/api-response";
import { requireRole } from "@/lib/auth";
import { parseIdParam, parseJsonBody } from "@/lib/request";
import { verifyDamageReportSchema } from "@/lib/validations/maintenance.schema";
import { verifyDamageReport } from "@/server/services/maintenance.service";

interface RouteContext {
  params: Promise<{ id: string }>;
}

async function handleVerify(request: NextRequest, context: RouteContext) {
  try {
    const staff = await requireRole("LAB_ASSISTANT");
    const { id: rawId } = await context.params;
    const id = parseIdParam(rawId, "damage report ID");
    const input = await parseJsonBody(request, verifyDamageReportSchema);

    const updated = await verifyDamageReport(staff.id, id, input);
    return ok(updated);
  } catch (error: unknown) {
    return handleApiError(error);
  }
}

export const PATCH = handleVerify;
export const POST = handleVerify;
