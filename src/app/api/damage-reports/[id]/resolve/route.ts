import type { NextRequest } from "next/server";
import { handleApiError, ok } from "@/lib/api-response";
import { requireRole } from "@/lib/auth";
import { ValidationError } from "@/lib/errors";
import { resolveDamageReportSchema } from "@/lib/validations/maintenance.schema";
import { resolveDamageReport } from "@/server/services/maintenance.service";

interface RouteContext {
  params: Promise<{ id: string }>;
}

async function handleResolve(request: NextRequest, context: RouteContext) {
  try {
    const staff = await requireRole("LAB_ASSISTANT");
    const { id } = await context.params;

    let body: unknown;
    try {
      body = await request.json();
    } catch {
      throw new ValidationError("Invalid JSON request body.");
    }

    const parsed = resolveDamageReportSchema.safeParse(body);
    if (!parsed.success) {
      throw new ValidationError("Validation failed.", parsed.error.flatten());
    }

    const updated = await resolveDamageReport(staff.id, id, parsed.data);
    return ok(updated);
  } catch (error: unknown) {
    return handleApiError(error);
  }
}

export const PATCH = handleResolve;
export const POST = handleResolve;
