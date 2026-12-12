import type { NextRequest } from "next/server";
import { created, handleApiError, ok } from "@/lib/api-response";
import { requireRole, requireUser } from "@/lib/auth";
import { ValidationError } from "@/lib/errors";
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

    let body: unknown;
    try {
      body = await request.json();
    } catch {
      throw new ValidationError("Invalid JSON request body.");
    }

    const parsed = createLocationSchema.safeParse(body);
    if (!parsed.success) {
      throw new ValidationError("Validation failed.", parsed.error.flatten());
    }

    const location = await createLocation(admin.id, parsed.data);
    return created(location);
  } catch (error: unknown) {
    return handleApiError(error);
  }
}
