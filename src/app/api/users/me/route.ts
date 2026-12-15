import type { NextRequest } from "next/server";
import { handleApiError, ok } from "@/lib/api-response";
import { requireUser } from "@/lib/auth";
import { parseJsonBody } from "@/lib/request";
import { updateProfileSchema } from "@/lib/validations/user.schema";
import { toPublicUser, updateOwnProfile } from "@/server/services/user.service";

export async function GET() {
  try {
    const user = await requireUser();
    return ok(toPublicUser(user));
  } catch (error: unknown) {
    return handleApiError(error);
  }
}

export async function PATCH(request: NextRequest) {
  try {
    const user = await requireUser();
    const input = await parseJsonBody(request, updateProfileSchema);

    const updatedUser = await updateOwnProfile(user.id, input);
    return ok(toPublicUser(updatedUser));
  } catch (error: unknown) {
    return handleApiError(error);
  }
}
