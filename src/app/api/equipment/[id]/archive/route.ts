import type { NextRequest } from "next/server";
import { handleApiError, ok } from "@/lib/api-response";
import { requireRole } from "@/lib/auth";
import { parseIdParam, parseJsonBody } from "@/lib/request";
import { archiveEquipmentSchema } from "@/lib/validations/equipment.schema";
import { archiveEquipment } from "@/server/services/equipment.service";

interface RouteContext {
  params: Promise<{ id: string }>;
}

async function handleArchive(request: NextRequest, context: RouteContext) {
  try {
    const admin = await requireRole("ADMIN");
    const { id: rawId } = await context.params;
    const id = parseIdParam(rawId, "equipment ID");
    const input = await parseJsonBody(request, archiveEquipmentSchema);

    const updated = await archiveEquipment(admin.id, id, input, {
      actorEmail: admin.email,
    });
    return ok(updated);
  } catch (error: unknown) {
    return handleApiError(error);
  }
}

export const PATCH = handleArchive;
export const POST = handleArchive;
