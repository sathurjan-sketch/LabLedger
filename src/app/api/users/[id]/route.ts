import type { NextRequest } from "next/server";
import { handleApiError, ok } from "@/lib/api-response";
import { requireRole } from "@/lib/auth";
import { parseIdParam, parseJsonBody } from "@/lib/request";
import { updateUserAdminSchema } from "@/lib/validations/user.schema";
import {
  toPublicUser,
  updateUserByAdmin,
} from "@/server/services/user.service";

interface RouteContext {
  params: Promise<{ id: string }>;
}

export async function PATCH(request: NextRequest, context: RouteContext) {
  try {
    const admin = await requireRole("ADMIN");
    const { id: rawId } = await context.params;
    const id = parseIdParam(rawId, "user ID");
    const input = await parseJsonBody(request, updateUserAdminSchema);

    const updatedUser = await updateUserByAdmin(admin.id, id, input);
    return ok(toPublicUser(updatedUser));
  } catch (error: unknown) {
    return handleApiError(error);
  }
}
