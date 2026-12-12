import { handleApiError, ok } from "@/lib/api-response";
import { requireUser } from "@/lib/auth";
import { getDashboardSummary } from "@/server/services/dashboard.service";

export async function GET() {
  try {
    const user = await requireUser();
    const summary = await getDashboardSummary({
      id: user.id,
      role: user.role,
    });
    return ok(summary);
  } catch (error: unknown) {
    return handleApiError(error);
  }
}
