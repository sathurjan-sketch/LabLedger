import type { NextRequest } from "next/server";
import { handleApiError } from "@/lib/api-response";
import { requireRole } from "@/lib/auth";
import { ValidationError } from "@/lib/errors";
import { equipmentStatusSchema } from "@/lib/validations/equipment.schema";
import {
  generateInventoryCsv,
  type InventoryReportFilters,
} from "@/server/services/report.service";

export async function GET(request: NextRequest) {
  try {
    await requireRole("LAB_ASSISTANT");
    const searchParams = request.nextUrl.searchParams;

    const filters: InventoryReportFilters = {};

    const includeArchivedRaw = searchParams.get("includeArchived");
    if (includeArchivedRaw !== null && includeArchivedRaw.trim() !== "") {
      if (includeArchivedRaw === "true") {
        filters.includeArchived = true;
      } else if (includeArchivedRaw === "false") {
        filters.includeArchived = false;
      } else {
        throw new ValidationError("Invalid includeArchived parameter.");
      }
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
      filters.categoryId = categoryIdRaw;
    }

    const locationIdRaw = searchParams.get("locationId")?.trim();
    if (locationIdRaw) {
      filters.locationId = locationIdRaw;
    }

    const csv = await generateInventoryCsv(filters);

    return new Response(csv, {
      status: 200,
      headers: {
        "Content-Type": "text/csv; charset=utf-8",
        "Content-Disposition": 'attachment; filename="labledger-inventory.csv"',
        "Cache-Control": "no-store",
      },
    });
  } catch (error: unknown) {
    return handleApiError(error);
  }
}
