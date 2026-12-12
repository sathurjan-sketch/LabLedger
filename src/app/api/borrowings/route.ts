import type { NextRequest } from "next/server";
import { created, handleApiError, ok } from "@/lib/api-response";
import { requireUser } from "@/lib/auth";
import { ValidationError } from "@/lib/errors";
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

    const overdueOnlyRaw = searchParams.get("overdueOnly");
    let overdueOnly: boolean | undefined;
    if (overdueOnlyRaw !== null && overdueOnlyRaw.trim() !== "") {
      if (overdueOnlyRaw === "true") {
        overdueOnly = true;
      } else if (overdueOnlyRaw === "false") {
        overdueOnly = false;
      } else {
        throw new ValidationError("Invalid overdueOnly filter.", {
          fieldErrors: {
            overdueOnly: ["overdueOnly must be true or false."],
          },
        });
      }
    }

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

    let body: unknown;
    try {
      body = await request.json();
    } catch {
      throw new ValidationError("Invalid JSON request body.");
    }

    const parsed = createBorrowRequestSchema.safeParse(body);
    if (!parsed.success) {
      throw new ValidationError("Validation failed.", parsed.error.flatten());
    }

    const borrowRequest = await createBorrowRequest(user.id, parsed.data);
    return created(borrowRequest);
  } catch (error: unknown) {
    return handleApiError(error);
  }
}
