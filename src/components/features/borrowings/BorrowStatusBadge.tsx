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
      "border-amber-200/80 bg-[#fef6dd] text-[#a16207] hover:bg-[#fef6dd]",
    Icon: Clock,
  },
  APPROVED: {
    label: "Approved",
    className: "border-sky-200/80 bg-[#e5f2ff] text-[#0369a1] hover:bg-[#e5f2ff]",
    Icon: CheckCircle2,
  },
  ISSUED: {
    label: "Issued",
    className:
      "border-blue-200/80 bg-[#e8f0fe] text-[#1d4ed8] hover:bg-[#e8f0fe]",
    Icon: ArrowLeftRight,
  },
  RETURNED: {
    label: "Returned",
    className:
      "border-emerald-200/80 bg-[#e6f7ef] text-[#0f7a53] hover:bg-[#e6f7ef]",
    Icon: PackageCheck,
  },
  REJECTED: {
    label: "Rejected",
    className:
      "border-rose-200/80 bg-[#feecef] text-[#be123c] hover:bg-[#feecef]",
    Icon: XCircle,
  },
  CANCELLED: {
    label: "Cancelled",
    className:
      "border-slate-200/90 bg-slate-100 text-slate-600 hover:bg-slate-100",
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
          "inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-medium",
          statusClassName
        )}
        aria-label={`Borrow status: ${label}`}
      >
        <Icon className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
        <span>{label}</span>
      </Badge>
      {overdue ? (
        <Badge
          variant="outline"
          className="inline-flex items-center gap-1 rounded-full border-rose-300 bg-[#feecef] px-2.5 py-0.5 text-xs font-semibold text-[#be123c] hover:bg-[#feecef]"
          aria-label="Loan is overdue"
        >
          <AlertTriangle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
          <span>Overdue</span>
        </Badge>
      ) : null}
    </span>
  );
}
