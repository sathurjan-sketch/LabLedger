import type { EquipmentStatus } from "@prisma/client";
import {
  AlertTriangle,
  ArrowLeftRight,
  CheckCircle2,
  Wrench,
  type LucideIcon,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";

interface StatusMeta {
  label: string;
  className: string;
  Icon: LucideIcon;
}

const STATUS_META: Readonly<Record<EquipmentStatus, StatusMeta>> = {
  AVAILABLE: {
    label: "Available",
    className:
      "border-emerald-200 bg-emerald-50 text-emerald-800 hover:bg-emerald-50",
    Icon: CheckCircle2,
  },
  BORROWED: {
    label: "Borrowed",
    className: "border-blue-200 bg-blue-50 text-blue-800 hover:bg-blue-50",
    Icon: ArrowLeftRight,
  },
  DAMAGED: {
    label: "Damaged",
    className: "border-red-200 bg-red-50 text-red-800 hover:bg-red-50",
    Icon: AlertTriangle,
  },
  IN_MAINTENANCE: {
    label: "In Maintenance",
    className: "border-amber-200 bg-amber-50 text-amber-800 hover:bg-amber-50",
    Icon: Wrench,
  },
};

export interface EquipmentStatusBadgeProps {
  status: EquipmentStatus;
  className?: string;
}

export function EquipmentStatusBadge({
  status,
  className,
}: EquipmentStatusBadgeProps) {
  const { label, className: statusClassName, Icon } = STATUS_META[status];

  return (
    <Badge
      variant="outline"
      className={cn(
        "inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-xs font-medium",
        statusClassName,
        className
      )}
      aria-label={`Status: ${label}`}
    >
      <Icon className="h-3 w-3 shrink-0" aria-hidden="true" />
      <span>{label}</span>
    </Badge>
  );
}
