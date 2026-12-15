import type { NextRequest } from "next/server";
import { handleApiError, ok } from "@/lib/api-response";
import { requireUser } from "@/lib/auth";
import { parseIdParam, verifySameOrigin } from "@/lib/request";
import { cancelBorrowRequest } from "@/server/services/borrowing.service";

interface RouteContext {
  params: Promise<{ id: string }>;
}

async function handleCancel(request: NextRequest, context: RouteContext) {
  try {
    const user = await requireUser();
    verifySameOrigin(request);
    const { id: rawId } = await context.params;
    const id = parseIdParam(rawId, "borrow request ID");
    const updated = await cancelBorrowRequest(user.id, id);
    return ok(updated);
  } catch (error: unknown) {
    return handleApiError(error);
  }
}

export const PATCH = handleCancel;
export const POST = handleCancel;
