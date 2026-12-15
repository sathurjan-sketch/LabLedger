import type { NextRequest } from "next/server";
import type { Role } from "@prisma/client";
import { z } from "zod";
import { handleApiError, ok } from "@/lib/api-response";
import { requireRole } from "@/lib/auth";
import { ValidationError } from "@/lib/errors";
import { parseBooleanParam } from "@/lib/request";
import { userRoleSchema } from "@/lib/validations/user.schema";
import { listUsers, toPublicUser } from "@/server/services/user.service";

const paginationSchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(100).default(100),
});

export async function GET(request: NextRequest) {
  try {
    await requireRole("ADMIN");

    const searchParams = request.nextUrl.searchParams;
    const searchParam = searchParams.get("search");
    const roleParam = searchParams.get("role");
    const isActiveParam = searchParams.get("isActive");
    const pageRaw = searchParams.get("page");
    const pageSizeRaw = searchParams.get("pageSize");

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

    const isActive = parseBooleanParam(isActiveParam, "isActive");

    const pagination =
      pageRaw !== null || pageSizeRaw !== null
        ? paginationSchema.safeParse({
            page: pageRaw ?? undefined,
            pageSize: pageSizeRaw ?? undefined,
          })
        : null;

    if (pagination && !pagination.success) {
      throw new ValidationError(
        "Invalid pagination parameters.",
        pagination.error.flatten()
      );
    }

    const users = await listUsers({
      search: searchParam ?? undefined,
      role,
      isActive,
      ...(pagination?.success
        ? { page: pagination.data.page, pageSize: pagination.data.pageSize }
        : {}),
    });

    return ok(users.map(toPublicUser));
  } catch (error: unknown) {
    return handleApiError(error);
  }
}
