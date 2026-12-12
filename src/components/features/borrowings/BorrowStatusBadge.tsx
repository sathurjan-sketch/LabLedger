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
      "border-amber-300 bg-amber-50 text-amber-900 hover:bg-amber-50",
    Icon: Clock,
  },
  APPROVED: {
    label: "Approved",
    className: "border-sky-300 bg-sky-50 text-sky-900 hover:bg-sky-50",
    Icon: CheckCircle2,
  },
  ISSUED: {
    label: "Issued",
    className: "border-blue-300 bg-blue-50 text-blue-900 hover:bg-blue-50",
    Icon: ArrowLeftRight,
  },
  RETURNED: {
    label: "Returned",
    className:
      "border-emerald-300 bg-emerald-50 text-emerald-900 hover:bg-emerald-50",
    Icon: PackageCheck,
  },
  REJECTED: {
    label: "Rejected",
    className:
      "border-destructive/40 bg-destructive/10 text-destructive hover:bg-destructive/10",
    Icon: XCircle,
  },
  CANCELLED: {
    label: "Cancelled",
    className:
      "border-slate-300 bg-slate-100 text-slate-700 hover:bg-slate-100",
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
        className={cn("inline-flex items-center gap-1 font-medium", statusClassName)}
        aria-label={`Borrow status: ${label}`}
      >
        <Icon className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
        <span>{label}</span>
      </Badge>
      {overdue ? (
        <Badge
          variant="outline"
          className="inline-flex items-center gap-1 border-destructive/50 bg-destructive/15 font-semibold text-destructive hover:bg-destructive/15"
          aria-label="Loan is overdue"
        >
          <AlertTriangle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
          <span>Overdue</span>
        </Badge>
      ) : null}
    </span>
  );
}
