import { revalidatePath, revalidateTag } from "next/cache";
import { handleApiError, ok } from "@/lib/api-response";
import { requireRole } from "@/lib/auth";
import { resetDemoDatabase } from "@/server/services/demo-reset.service";

export async function POST() {
  try {
    const admin = await requireRole("ADMIN");
    await resetDemoDatabase(admin.id);

    try {
      revalidateTag("user-lookup");
      revalidateTag("taxonomy");
      revalidateTag("sidebar-counts");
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
