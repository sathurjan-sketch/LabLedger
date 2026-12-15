import type { NextRequest } from "next/server";
import { handleApiError, ok } from "@/lib/api-response";
import { requireRole, requireUser } from "@/lib/auth";
import { parseIdParam, parseJsonBody, verifySameOrigin } from "@/lib/request";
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
    const { id: rawId } = await context.params;
    const id = parseIdParam(rawId, "equipment ID");
    const equipment = await getEquipmentById(id);
    return ok(equipment);
  } catch (error: unknown) {
    return handleApiError(error);
  }
}

export async function PATCH(request: NextRequest, context: RouteContext) {
  try {
    const actor = await requireRole("LAB_ASSISTANT");
    const { id: rawId } = await context.params;
    const id = parseIdParam(rawId, "equipment ID");
    const input = await parseJsonBody(request, updateEquipmentSchema);

    const updated = await updateEquipment(actor.id, id, input);
    return ok(updated);
  } catch (error: unknown) {
    return handleApiError(error);
  }
}

export async function DELETE(request: NextRequest, context: RouteContext) {
  try {
    const admin = await requireRole("ADMIN");
    verifySameOrigin(request);
    const { id: rawId } = await context.params;
    const id = parseIdParam(rawId, "equipment ID");

    await deleteEquipment(admin.id, id, { actorEmail: admin.email });
    return ok({ deleted: true, id });
  } catch (error: unknown) {
    return handleApiError(error);
  }
}
