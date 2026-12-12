import type { NextRequest } from "next/server";
import { handleApiError, ok } from "@/lib/api-response";
import { requireRole } from "@/lib/auth";
import { approveBorrowRequest } from "@/server/services/borrowing.service";

interface RouteContext {
  params: Promise<{ id: string }>;
}

async function handleApprove(_request: NextRequest, context: RouteContext) {
  try {
    const staff = await requireRole("LAB_ASSISTANT");
    const { id } = await context.params;
    const updated = await approveBorrowRequest(staff.id, id);
    return ok(updated);
  } catch (error: unknown) {
    return handleApiError(error);
  }
}

export const PATCH = handleApprove;
export const POST = handleApprove;
