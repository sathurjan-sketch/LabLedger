import type { NextRequest } from "next/server";
import { created, handleApiError, ok } from "@/lib/api-response";
import { requireRole, requireUser } from "@/lib/auth";
import { parseJsonBody } from "@/lib/request";
import { createCategorySchema } from "@/lib/validations/taxonomy.schema";
import {
  createCategory,
  listCategories,
} from "@/server/services/taxonomy.service";

export async function GET() {
  try {
    await requireUser();
    const categories = await listCategories();
    return ok(categories);
  } catch (error: unknown) {
    return handleApiError(error);
  }
}

export async function POST(request: NextRequest) {
  try {
    const admin = await requireRole("ADMIN");
    const input = await parseJsonBody(request, createCategorySchema);

    const category = await createCategory(admin.id, input);
    return created(category);
  } catch (error: unknown) {
    return handleApiError(error);
  }
}
