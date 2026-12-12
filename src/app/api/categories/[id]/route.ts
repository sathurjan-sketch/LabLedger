import type { NextRequest } from "next/server";
import { handleApiError, ok } from "@/lib/api-response";
import { requireRole } from "@/lib/auth";
import { ValidationError } from "@/lib/errors";
import { updateCategorySchema } from "@/lib/validations/taxonomy.schema";
import {
  deleteCategory,
  updateCategory,
} from "@/server/services/taxonomy.service";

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

    const parsed = updateCategorySchema.safeParse(body);
    if (!parsed.success) {
      throw new ValidationError("Validation failed.", parsed.error.flatten());
    }

    const updated = await updateCategory(admin.id, id, parsed.data);
    return ok(updated);
  } catch (error: unknown) {
    return handleApiError(error);
  }
}

export async function DELETE(_request: NextRequest, context: RouteContext) {
  try {
    const admin = await requireRole("ADMIN");
    const { id } = await context.params;

    await deleteCategory(admin.id, id, { actorEmail: admin.email });
    return ok({ deleted: true, id });
  } catch (error: unknown) {
    return handleApiError(error);
  }
}
