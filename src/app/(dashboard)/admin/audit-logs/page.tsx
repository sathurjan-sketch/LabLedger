import { redirect } from "next/navigation";
import {
  AuditLogViewer,
  type SerializedAuditLogList,
} from "@/components/features/admin/AuditLogViewer";
import { requireRole } from "@/lib/auth";
import { ForbiddenError, UnauthorizedError } from "@/lib/errors";
import { listAuditLogs } from "@/server/services/audit.service";

export const dynamic = "force-dynamic";

export default async function AdminAuditLogsPage() {
  try {
    await requireRole("ADMIN");
  } catch (error: unknown) {
    if (error instanceof UnauthorizedError) {
      redirect("/sign-in");
    }
    if (error instanceof ForbiddenError) {
      redirect("/dashboard");
    }
    throw error;
  }

  const result = await listAuditLogs({ page: 1, pageSize: 25 });

  const initialData: SerializedAuditLogList = {
    total: result.total,
    page: result.page,
    pageSize: result.pageSize,
    items: result.items.map((item) => ({
      id: item.id,
      actorId: item.actorId,
      action: item.action,
      entityType: item.entityType,
      entityId: item.entityId,
      metadata: item.metadata,
      createdAt: item.createdAt.toISOString(),
      actor: item.actor,
    })),
  };

  return (
    <div className="mx-auto max-w-[1440px]">
      <AuditLogViewer initialData={initialData} />
    </div>
  );
}
