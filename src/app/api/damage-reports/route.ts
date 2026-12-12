import type { NextRequest } from "next/server";
import { created, handleApiError, ok } from "@/lib/api-response";
import { requireUser } from "@/lib/auth";
import { ValidationError } from "@/lib/errors";
import {
  createDamageReportSchema,
  damageReportFilterSchema,
} from "@/lib/validations/maintenance.schema";
import {
  createDamageReport,
  listDamageReports,
} from "@/server/services/maintenance.service";

export async function GET(request: NextRequest) {
  try {
    const user = await requireUser();
    const searchParams = request.nextUrl.searchParams;

    const rawFilters = {
      status: searchParams.get("status") || undefined,
      equipmentId: searchParams.get("equipmentId") ?? undefined,
      reportedById: searchParams.get("reportedById") ?? undefined,
      page: searchParams.get("page") ?? undefined,
      pageSize: searchParams.get("pageSize") ?? undefined,
    };

    const parsed = damageReportFilterSchema.safeParse(rawFilters);
    if (!parsed.success) {
      throw new ValidationError(
        "Invalid filter parameters.",
        parsed.error.flatten()
      );
    }

    const result = await listDamageReports(
      { id: user.id, role: user.role },
      parsed.data
    );
    return ok(result);
  } catch (error: unknown) {
    return handleApiError(error);
  }
}

export async function POST(request: NextRequest) {
  try {
    const user = await requireUser();

    let body: unknown;
    try {
      body = await request.json();
    } catch {
      throw new ValidationError("Invalid JSON request body.");
    }

    const parsed = createDamageReportSchema.safeParse(body);
    if (!parsed.success) {
      throw new ValidationError("Validation failed.", parsed.error.flatten());
    }

    const report = await createDamageReport(
      { id: user.id, role: user.role },
      parsed.data
    );
    return created(report);
  } catch (error: unknown) {
    return handleApiError(error);
  }
}
