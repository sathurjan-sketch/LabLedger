import type { NextRequest } from "next/server";
import { handleApiError } from "@/lib/api-response";
import { requireRole } from "@/lib/auth";
import { ValidationError } from "@/lib/errors";
import { parseBooleanParam, parseIdParam } from "@/lib/request";
import { equipmentStatusSchema } from "@/lib/validations/equipment.schema";
import {
  streamInventoryCsv,
  type InventoryReportFilters,
} from "@/server/services/report.service";

export async function GET(request: NextRequest) {
  try {
    await requireRole("LAB_ASSISTANT");
    const searchParams = request.nextUrl.searchParams;

    const filters: InventoryReportFilters = {};

    const includeArchived = parseBooleanParam(
      searchParams.get("includeArchived"),
      "includeArchived"
    );
    if (includeArchived !== undefined) {
      filters.includeArchived = includeArchived;
    }

    const statusRaw = searchParams.get("status");
    if (statusRaw !== null && statusRaw.trim() !== "") {
      const parsedStatus = equipmentStatusSchema.safeParse(statusRaw.trim());
      if (!parsedStatus.success) {
        throw new ValidationError("Invalid status filter.");
      }
      filters.status = parsedStatus.data;
    }

    const categoryIdRaw = searchParams.get("categoryId")?.trim();
    if (categoryIdRaw) {
      filters.categoryId = parseIdParam(categoryIdRaw, "category ID");
    }

    const locationIdRaw = searchParams.get("locationId")?.trim();
    if (locationIdRaw) {
      filters.locationId = parseIdParam(locationIdRaw, "location ID");
    }

    const csvStream = streamInventoryCsv(filters);

    return new Response(csvStream, {
      status: 200,
      headers: {
        "Content-Type": "text/csv; charset=utf-8",
        "Content-Disposition": 'attachment; filename="labledger-inventory.csv"',
        "Cache-Control": "no-store",
        "X-Content-Type-Options": "nosniff",
      },
    });
  } catch (error: unknown) {
    return handleApiError(error);
  }
}
