import type { NextRequest } from "next/server";
import { handleApiError, ok } from "@/lib/api-response";
import { requireRole } from "@/lib/auth";
import { parseIdParam, verifySameOrigin } from "@/lib/request";
import { approveBorrowRequest } from "@/server/services/borrowing.service";

interface RouteContext {
  params: Promise<{ id: string }>;
}

async function handleApprove(request: NextRequest, context: RouteContext) {
  try {
    const staff = await requireRole("LAB_ASSISTANT");
    verifySameOrigin(request);
    const { id: rawId } = await context.params;
    const id = parseIdParam(rawId, "borrow request ID");
    const updated = await approveBorrowRequest(staff.id, id);
    return ok(updated);
  } catch (error: unknown) {
    return handleApiError(error);
  }
}

export const PATCH = handleApprove;
export const POST = handleApprove;
