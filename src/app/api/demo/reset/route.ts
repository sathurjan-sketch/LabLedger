import { revalidatePath, revalidateTag } from "next/cache";
import { handleApiError, ok } from "@/lib/api-response";
import { requireRole } from "@/lib/auth";
import { isDemoModeEnabled } from "@/lib/env";
import { NotFoundError } from "@/lib/errors";
import { resetDemoDatabase } from "@/server/services/demo-reset.service";

export async function POST() {
  try {
    const admin = await requireRole("ADMIN");
    if (!isDemoModeEnabled()) {
      throw new NotFoundError("Demo reset is disabled.");
    }

    await resetDemoDatabase(admin.id);

    try {
      revalidateTag("taxonomy");
      revalidatePath("/dashboard");
      revalidatePath("/equipment");
      revalidatePath("/borrowings");
      revalidatePath("/maintenance");
      revalidatePath("/admin/taxonomy");
      revalidatePath("/admin/users");
      revalidatePath("/admin/audit-logs");
    } catch {
      // Ignore Next.js cache revalidation outside a request lifecycle (e.g., Vitest)
    }

    return ok({ reset: true });
  } catch (error: unknown) {
    return handleApiError(error);
  }
}
