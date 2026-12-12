import type { NextRequest } from "next/server";
import { handleApiError } from "@/lib/api-response";
import { requireRole } from "@/lib/auth";
import { ValidationError } from "@/lib/errors";
import { borrowStatusSchema } from "@/lib/validations/borrowing.schema";
import {
  generateBorrowingsCsv,
  type BorrowingsReportFilters,
} from "@/server/services/report.service";

export async function GET(request: NextRequest) {
  try {
    await requireRole("LAB_ASSISTANT");
    const searchParams = request.nextUrl.searchParams;

    const filters: BorrowingsReportFilters = {};

    const overdueOnlyRaw = searchParams.get("overdueOnly");
    if (overdueOnlyRaw !== null && overdueOnlyRaw.trim() !== "") {
      if (overdueOnlyRaw === "true") {
        filters.overdueOnly = true;
      } else if (overdueOnlyRaw === "false") {
        filters.overdueOnly = false;
      } else {
        throw new ValidationError("Invalid overdueOnly parameter.");
      }
    }

    const statusRaw = searchParams.get("status");
    if (statusRaw !== null && statusRaw.trim() !== "") {
      const parsedStatus = borrowStatusSchema.safeParse(statusRaw.trim());
      if (!parsedStatus.success) {
        throw new ValidationError("Invalid status filter.");
      }
      filters.status = parsedStatus.data;
    }

    const csv = await generateBorrowingsCsv(filters);

    return new Response(csv, {
      status: 200,
      headers: {
        "Content-Type": "text/csv; charset=utf-8",
        "Content-Disposition":
          'attachment; filename="labledger-borrowings.csv"',
        "Cache-Control": "no-store",
      },
    });
  } catch (error: unknown) {
    return handleApiError(error);
  }
}
