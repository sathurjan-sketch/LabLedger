import type { NextRequest } from "next/server";
import { handleApiError, ok } from "@/lib/api-response";
import { requireRole } from "@/lib/auth";
import { parseIdParam, parseJsonBody } from "@/lib/request";
import { returnBorrowRequestSchema } from "@/lib/validations/borrowing.schema";
import { returnBorrowRequest } from "@/server/services/borrowing.service";

interface RouteContext {
  params: Promise<{ id: string }>;
}

async function handleReturn(request: NextRequest, context: RouteContext) {
  try {
    const staff = await requireRole("LAB_ASSISTANT");
    const { id: rawId } = await context.params;
    const id = parseIdParam(rawId, "borrow request ID");
    const input = await parseJsonBody(request, returnBorrowRequestSchema);

    const updated = await returnBorrowRequest(staff.id, id, input);
    return ok(updated);
  } catch (error: unknown) {
    return handleApiError(error);
  }
}

export const PATCH = handleReturn;
export const POST = handleReturn;
