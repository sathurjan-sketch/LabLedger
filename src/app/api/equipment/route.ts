import type { NextRequest } from "next/server";
import { created, handleApiError, ok } from "@/lib/api-response";
import { hasRequiredRole, requireRole, requireUser } from "@/lib/auth";
import { ValidationError } from "@/lib/errors";
import {
  createEquipmentSchema,
  equipmentFilterSchema,
} from "@/lib/validations/equipment.schema";
import {
  createEquipment,
  listEquipment,
} from "@/server/services/equipment.service";

export async function GET(request: NextRequest) {
  try {
    const user = await requireUser();
    const searchParams = request.nextUrl.searchParams;

    const includeArchivedRaw = searchParams.get("includeArchived");
    let includeArchived: boolean | undefined;
    if (includeArchivedRaw !== null && includeArchivedRaw.trim() !== "") {
      if (includeArchivedRaw === "true") {
        includeArchived = true;
      } else if (includeArchivedRaw === "false") {
        includeArchived = false;
      } else {
        throw new ValidationError("Invalid includeArchived parameter.", {
          fieldErrors: {
            includeArchived: ["includeArchived must be true or false."],
          },
        });
      }
    }

    const rawFilters = {
      search: searchParams.get("search") ?? undefined,
      status: searchParams.get("status") || undefined,
      categoryId: searchParams.get("categoryId") ?? undefined,
      locationId: searchParams.get("locationId") ?? undefined,
      includeArchived: hasRequiredRole(user.role, "LAB_ASSISTANT")
        ? includeArchived
        : false,
      page: searchParams.get("page") ?? undefined,
      pageSize: searchParams.get("pageSize") ?? undefined,
    };

    const parsed = equipmentFilterSchema.safeParse(rawFilters);
    if (!parsed.success) {
      throw new ValidationError("Invalid filter parameters.", parsed.error.flatten());
    }

    const result = await listEquipment(parsed.data);
    return ok(result);
  } catch (error: unknown) {
    return handleApiError(error);
  }
}

export async function POST(request: NextRequest) {
  try {
    const actor = await requireRole("LAB_ASSISTANT");

    let body: unknown;
    try {
      body = await request.json();
    } catch {
      throw new ValidationError("Invalid JSON request body.");
    }

    const parsed = createEquipmentSchema.safeParse(body);
    if (!parsed.success) {
      throw new ValidationError("Validation failed.", parsed.error.flatten());
    }

    const equipment = await createEquipment(actor.id, parsed.data);
    return created(equipment);
  } catch (error: unknown) {
    return handleApiError(error);
  }
}
