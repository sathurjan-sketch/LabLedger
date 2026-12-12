import type { NextRequest } from "next/server";
import { handleApiError, ok } from "@/lib/api-response";
import { requireRole } from "@/lib/auth";
import { ValidationError } from "@/lib/errors";
import { updateUserAdminSchema } from "@/lib/validations/user.schema";
import { updateUserByAdmin } from "@/server/services/user.service";

interface RouteContext {
  params: Promise<{ id: string }>;
}

export async function PATCH(request: NextRequest, context: RouteContext) {
  try {
    const admin = await requireRole("ADMIN");
    const { id } = await context.params;

    let body: unknown;
    try {
      body = await request.json();
    } catch {
      throw new ValidationError("Invalid JSON request body.");
    }

    const parsed = updateUserAdminSchema.safeParse(body);
    if (!parsed.success) {
      throw new ValidationError("Validation failed.", parsed.error.flatten());
    }

    const updatedUser = await updateUserByAdmin(admin.id, id, parsed.data);
    return ok(updatedUser);
  } catch (error: unknown) {
    return handleApiError(error);
  }
}
