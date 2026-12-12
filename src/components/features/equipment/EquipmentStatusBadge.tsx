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
      "border-emerald-300 bg-emerald-50 text-emerald-900 hover:bg-emerald-50",
    Icon: CheckCircle2,
  },
  BORROWED: {
    label: "Borrowed",
    className: "border-blue-300 bg-blue-50 text-blue-900 hover:bg-blue-50",
    Icon: ArrowLeftRight,
  },
  DAMAGED: {
    label: "Damaged",
    className:
      "border-destructive/40 bg-destructive/10 text-destructive hover:bg-destructive/10",
    Icon: AlertTriangle,
  },
  IN_MAINTENANCE: {
    label: "In Maintenance",
    className:
      "border-amber-300 bg-amber-50 text-amber-900 hover:bg-amber-50",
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
        "inline-flex items-center gap-1.5 font-medium",
        statusClassName,
        className
      )}
      aria-label={`Status: ${label}`}
    >
      <Icon className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
      <span>{label}</span>
    </Badge>
  );
}
