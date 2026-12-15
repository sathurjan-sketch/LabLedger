import type { NextRequest } from "next/server";
import { created, handleApiError, ok } from "@/lib/api-response";
import { requireUser } from "@/lib/auth";
import { ValidationError } from "@/lib/errors";
import { parseBooleanParam, parseJsonBody } from "@/lib/request";
import {
  borrowFilterSchema,
  createBorrowRequestSchema,
} from "@/lib/validations/borrowing.schema";
import {
  createBorrowRequest,
  listBorrowRequests,
} from "@/server/services/borrowing.service";

export async function GET(request: NextRequest) {
  try {
    const user = await requireUser();
    const searchParams = request.nextUrl.searchParams;
    const overdueOnly = parseBooleanParam(
      searchParams.get("overdueOnly"),
      "overdueOnly"
    );

    const rawFilters = {
      status: searchParams.get("status") || undefined,
      equipmentId: searchParams.get("equipmentId") ?? undefined,
      studentId: searchParams.get("studentId") ?? undefined,
      overdueOnly,
      page: searchParams.get("page") ?? undefined,
      pageSize: searchParams.get("pageSize") ?? undefined,
    };

    const parsed = borrowFilterSchema.safeParse(rawFilters);
    if (!parsed.success) {
      throw new ValidationError(
        "Invalid filter parameters.",
        parsed.error.flatten()
      );
    }

    const result = await listBorrowRequests(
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
    const input = await parseJsonBody(request, createBorrowRequestSchema);

    const borrowRequest = await createBorrowRequest(user.id, input);
    return created(borrowRequest);
  } catch (error: unknown) {
    return handleApiError(error);
  }
}
