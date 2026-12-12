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
    className: "border-amber-200 bg-amber-50 text-amber-800 hover:bg-amber-50",
    Icon: Clock,
  },
  APPROVED: {
    label: "Approved",
    className: "border-blue-200 bg-blue-50 text-blue-800 hover:bg-blue-50",
    Icon: CheckCircle2,
  },
  ISSUED: {
    label: "Issued",
    className: "border-blue-200 bg-blue-50 text-blue-800 hover:bg-blue-50",
    Icon: ArrowLeftRight,
  },
  RETURNED: {
    label: "Returned",
    className:
      "border-emerald-200 bg-emerald-50 text-emerald-800 hover:bg-emerald-50",
    Icon: PackageCheck,
  },
  REJECTED: {
    label: "Rejected",
    className: "border-red-200 bg-red-50 text-red-800 hover:bg-red-50",
    Icon: XCircle,
  },
  CANCELLED: {
    label: "Cancelled",
    className: "border-slate-200 bg-slate-100 text-slate-700 hover:bg-slate-100",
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
          "inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-xs font-medium",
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
          className="inline-flex items-center gap-1 rounded-md border-red-300 bg-red-50 px-2 py-0.5 text-xs font-medium text-red-800 hover:bg-red-50"
          aria-label="Loan is overdue"
        >
          <AlertTriangle className="h-3 w-3 shrink-0" aria-hidden="true" />
          <span>Overdue</span>
        </Badge>
      ) : null}
    </span>
  );
}
