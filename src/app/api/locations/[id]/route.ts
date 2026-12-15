import type { NextRequest } from "next/server";
import { handleApiError, ok } from "@/lib/api-response";
import { requireRole } from "@/lib/auth";
import { parseIdParam, parseJsonBody, verifySameOrigin } from "@/lib/request";
import { updateLocationSchema } from "@/lib/validations/taxonomy.schema";
import {
  deleteLocation,
  updateLocation,
} from "@/server/services/taxonomy.service";

interface RouteContext {
  params: Promise<{ id: string }>;
}

export async function PATCH(request: NextRequest, context: RouteContext) {
  try {
    const admin = await requireRole("ADMIN");
    const { id: rawId } = await context.params;
    const id = parseIdParam(rawId, "location ID");
    const input = await parseJsonBody(request, updateLocationSchema);

    const updated = await updateLocation(admin.id, id, input);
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
    const id = parseIdParam(rawId, "location ID");

    await deleteLocation(admin.id, id, { actorEmail: admin.email });
    return ok({ deleted: true, id });
  } catch (error: unknown) {
    return handleApiError(error);
  }
}
