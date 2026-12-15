import type { NextRequest } from "next/server";
import { created, handleApiError, ok } from "@/lib/api-response";
import { requireRole, requireUser } from "@/lib/auth";
import { parseJsonBody } from "@/lib/request";
import { createLocationSchema } from "@/lib/validations/taxonomy.schema";
import {
  createLocation,
  listLocations,
} from "@/server/services/taxonomy.service";

export async function GET() {
  try {
    await requireUser();
    const locations = await listLocations();
    return ok(locations);
  } catch (error: unknown) {
    return handleApiError(error);
  }
}

export async function POST(request: NextRequest) {
  try {
    const admin = await requireRole("ADMIN");
    const input = await parseJsonBody(request, createLocationSchema);

    const location = await createLocation(admin.id, input);
    return created(location);
  } catch (error: unknown) {
    return handleApiError(error);
  }
}
