import type { NextRequest } from "next/server";
import { handleApiError, ok } from "@/lib/api-response";
import { requireUser } from "@/lib/auth";
import { ValidationError } from "@/lib/errors";
import { updateProfileSchema } from "@/lib/validations/user.schema";
import { updateOwnProfile } from "@/server/services/user.service";

export async function GET() {
  try {
    const user = await requireUser();
    return ok(user);
  } catch (error: unknown) {
    return handleApiError(error);
  }
}

export async function PATCH(request: NextRequest) {
  try {
    const user = await requireUser();

    let body: unknown;
    try {
      body = await request.json();
    } catch {
      throw new ValidationError("Invalid JSON request body.");
    }

    const parsed = updateProfileSchema.safeParse(body);
    if (!parsed.success) {
      throw new ValidationError("Validation failed.", parsed.error.flatten());
    }

    const updatedUser = await updateOwnProfile(user.id, parsed.data);
    return ok(updatedUser);
  } catch (error: unknown) {
    return handleApiError(error);
  }
}
