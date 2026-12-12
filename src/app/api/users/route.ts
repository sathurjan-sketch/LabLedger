import type { NextRequest } from "next/server";
import type { Role } from "@prisma/client";
import { handleApiError, ok } from "@/lib/api-response";
import { requireRole } from "@/lib/auth";
import { ValidationError } from "@/lib/errors";
import { userRoleSchema } from "@/lib/validations/user.schema";
import { listUsers } from "@/server/services/user.service";

export async function GET(request: NextRequest) {
  try {
    await requireRole("ADMIN");

    const searchParams = request.nextUrl.searchParams;
    const searchParam = searchParams.get("search");
    const roleParam = searchParams.get("role");
    const isActiveParam = searchParams.get("isActive");

    let role: Role | undefined;
    if (roleParam !== null && roleParam.trim() !== "") {
      const parsedRole = userRoleSchema.safeParse(roleParam);
      if (!parsedRole.success) {
        throw new ValidationError("Invalid role filter.", {
          fieldErrors: {
            role: ["Role must be STUDENT, LAB_ASSISTANT, or ADMIN."],
          },
        });
      }
      role = parsedRole.data;
    }

    let isActive: boolean | undefined;
    if (isActiveParam !== null && isActiveParam.trim() !== "") {
      if (isActiveParam === "true") {
        isActive = true;
      } else if (isActiveParam === "false") {
        isActive = false;
      } else {
        throw new ValidationError("Invalid isActive filter.", {
          fieldErrors: {
            isActive: ["isActive must be true or false."],
          },
        });
      }
    }

    const users = await listUsers({
      search: searchParam ?? undefined,
      role,
      isActive,
    });

    return ok(users);
  } catch (error: unknown) {
    return handleApiError(error);
  }
}
