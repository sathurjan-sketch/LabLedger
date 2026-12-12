import type { BorrowStatus } from "@prisma/client";
import {
  AlertTriangle,
  ArrowLeftRight,
  Ban,
  CheckCircle2,
  Clock,
  PackageCheck,
  XCircle,
  type LucideIcon,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { cn, isOverdue } from "@/lib/utils";

interface BorrowStatusMeta {
  label: string;
  className: string;
  Icon: LucideIcon;
}

const STATUS_META: Readonly<Record<BorrowStatus, BorrowStatusMeta>> = {
  PENDING: {
    label: "Pending",
    className:
      "border-[#C18A27]/30 bg-[#C18A27]/[0.12] text-[#9A6B16] hover:bg-[#C18A27]/[0.12]",
    Icon: Clock,
  },
  APPROVED: {
    label: "Approved",
    className:
      "border-[#356AE6]/25 bg-[#356AE6]/10 text-[#356AE6] hover:bg-[#356AE6]/10",
    Icon: CheckCircle2,
  },
  ISSUED: {
    label: "Issued",
    className:
      "border-[#356AE6]/25 bg-[#356AE6]/10 text-[#356AE6] hover:bg-[#356AE6]/10",
    Icon: ArrowLeftRight,
  },
  RETURNED: {
    label: "Returned",
    className:
      "border-[#16835D]/25 bg-[#16835D]/10 text-[#16835D] hover:bg-[#16835D]/10",
    Icon: PackageCheck,
  },
  REJECTED: {
    label: "Rejected",
    className:
      "border-[#C44747]/25 bg-[#C44747]/10 text-[#C44747] hover:bg-[#C44747]/10",
    Icon: XCircle,
  },
  CANCELLED: {
    label: "Cancelled",
    className:
      "border-[#E1E6ED] bg-[#F3F5F8] text-[#64748B] hover:bg-[#F3F5F8]",
    Icon: Ban,
  },
};

export interface BorrowStatusBadgeProps {
  status: BorrowStatus;
  dueDate: Date | string;
  className?: string;
}

export function BorrowStatusBadge({
  status,
  dueDate,
  className,
}: BorrowStatusBadgeProps) {
  const { label, className: statusClassName, Icon } = STATUS_META[status];
  const overdue = isOverdue(status, dueDate);

  return (
    <span className={cn("inline-flex flex-wrap items-center gap-1.5", className)}>
      <Badge
        variant="outline"
        className={cn(
          "inline-flex items-center gap-1 rounded-[4px] border px-2 py-0.5 text-[11px] font-medium",
          statusClassName
        )}
        aria-label={`Borrow status: ${label}`}
      >
        <Icon className="h-3 w-3 shrink-0" aria-hidden="true" />
        <span>{label}</span>
      </Badge>
      {overdue ? (
        <Badge
          variant="outline"
          className="inline-flex items-center gap-1 rounded-[4px] border border-[#C44747]/30 bg-[#C44747]/10 px-2 py-0.5 text-[11px] font-medium text-[#C44747] hover:bg-[#C44747]/10"
          aria-label="Loan is overdue"
        >
          <AlertTriangle className="h-3 w-3 shrink-0" aria-hidden="true" />
          <span>Overdue</span>
        </Badge>
      ) : null}
    </span>
  );
}
