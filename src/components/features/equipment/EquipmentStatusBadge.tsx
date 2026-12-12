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
      "border-emerald-200/80 bg-[#e6f7ef] text-[#0f7a53] hover:bg-[#e6f7ef]",
    Icon: CheckCircle2,
  },
  BORROWED: {
    label: "Borrowed",
    className: "border-sky-200/80 bg-[#e5f2ff] text-[#0369a1] hover:bg-[#e5f2ff]",
    Icon: ArrowLeftRight,
  },
  DAMAGED: {
    label: "Damaged",
    className:
      "border-rose-200/80 bg-[#feecef] text-[#be123c] hover:bg-[#feecef]",
    Icon: AlertTriangle,
  },
  IN_MAINTENANCE: {
    label: "In Maintenance",
    className:
      "border-amber-200/80 bg-[#fef6dd] text-[#a16207] hover:bg-[#fef6dd]",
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
        "inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs font-medium",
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
