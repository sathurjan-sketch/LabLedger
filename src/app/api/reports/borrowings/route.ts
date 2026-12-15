import type { NextRequest } from "next/server";
import { handleApiError } from "@/lib/api-response";
import { requireRole } from "@/lib/auth";
import { ValidationError } from "@/lib/errors";
import { parseBooleanParam } from "@/lib/request";
import { borrowStatusSchema } from "@/lib/validations/borrowing.schema";
import {
  streamBorrowingsCsv,
  type BorrowingsReportFilters,
} from "@/server/services/report.service";

export async function GET(request: NextRequest) {
  try {
    await requireRole("LAB_ASSISTANT");
    const searchParams = request.nextUrl.searchParams;

    const filters: BorrowingsReportFilters = {};

    const overdueOnly = parseBooleanParam(
      searchParams.get("overdueOnly"),
      "overdueOnly"
    );
    if (overdueOnly !== undefined) {
      filters.overdueOnly = overdueOnly;
    }

    const statusRaw = searchParams.get("status");
    if (statusRaw !== null && statusRaw.trim() !== "") {
      const parsedStatus = borrowStatusSchema.safeParse(statusRaw.trim());
      if (!parsedStatus.success) {
        throw new ValidationError("Invalid status filter.");
      }
      filters.status = parsedStatus.data;
    }

    const csvStream = streamBorrowingsCsv(filters);

    return new Response(csvStream, {
      status: 200,
      headers: {
        "Content-Type": "text/csv; charset=utf-8",
        "Content-Disposition":
          'attachment; filename="labledger-borrowings.csv"',
        "Cache-Control": "no-store",
        "X-Content-Type-Options": "nosniff",
      },
    });
  } catch (error: unknown) {
    return handleApiError(error);
  }
}
