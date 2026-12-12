import type { NextRequest } from "next/server";
import { handleApiError, ok } from "@/lib/api-response";
import { requireRole, requireUser } from "@/lib/auth";
import { ValidationError } from "@/lib/errors";
import { updateEquipmentSchema } from "@/lib/validations/equipment.schema";
import {
  deleteEquipment,
  getEquipmentById,
  updateEquipment,
} from "@/server/services/equipment.service";

interface RouteContext {
  params: Promise<{ id: string }>;
}

export async function GET(_request: NextRequest, context: RouteContext) {
  try {
    await requireUser();
    const { id } = await context.params;
    const equipment = await getEquipmentById(id);
    return ok(equipment);
  } catch (error: unknown) {
    return handleApiError(error);
  }
}

export async function PATCH(request: NextRequest, context: RouteContext) {
  try {
    const actor = await requireRole("LAB_ASSISTANT");
    const { id } = await context.params;

    let body: unknown;
    try {
      body = await request.json();
    } catch {
      throw new ValidationError("Invalid JSON request body.");
    }

    const parsed = updateEquipmentSchema.safeParse(body);
    if (!parsed.success) {
      throw new ValidationError("Validation failed.", parsed.error.flatten());
    }

    const updated = await updateEquipment(actor.id, id, parsed.data);
    return ok(updated);
  } catch (error: unknown) {
    return handleApiError(error);
  }
}

export async function DELETE(_request: NextRequest, context: RouteContext) {
  try {
    const admin = await requireRole("ADMIN");
    const { id } = await context.params;

    await deleteEquipment(admin.id, id, { actorEmail: admin.email });
    return ok({ deleted: true, id });
  } catch (error: unknown) {
    return handleApiError(error);
  }
}
