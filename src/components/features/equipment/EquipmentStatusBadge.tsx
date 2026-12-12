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
      "border-[#16835D]/25 bg-[#16835D]/10 text-[#16835D] hover:bg-[#16835D]/10",
    Icon: CheckCircle2,
  },
  BORROWED: {
    label: "Borrowed",
    className:
      "border-[#356AE6]/25 bg-[#356AE6]/10 text-[#356AE6] hover:bg-[#356AE6]/10",
    Icon: ArrowLeftRight,
  },
  DAMAGED: {
    label: "Damaged",
    className:
      "border-[#C44747]/25 bg-[#C44747]/10 text-[#C44747] hover:bg-[#C44747]/10",
    Icon: AlertTriangle,
  },
  IN_MAINTENANCE: {
    label: "In Maintenance",
    className:
      "border-[#C18A27]/30 bg-[#C18A27]/[0.12] text-[#9A6B16] hover:bg-[#C18A27]/[0.12]",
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
        "inline-flex items-center gap-1 rounded-[4px] border px-2 py-0.5 text-[11px] font-medium",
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
