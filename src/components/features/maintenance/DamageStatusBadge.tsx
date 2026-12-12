import type { DamageStatus } from "@prisma/client";
import { AlertTriangle, CheckCircle2, Clock, Wrench } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";

interface StatusMeta {
  label: string;
  className: string;
  Icon: typeof Clock;
}

const DAMAGE_STATUS_META: Record<DamageStatus, StatusMeta> = {
  PENDING_VERIFICATION: {
    label: "Pending Verification",
    className: "border-amber-200 bg-amber-50 text-amber-800 hover:bg-amber-50",
    Icon: Clock,
  },
  VERIFIED: {
    label: "Verified",
    className: "border-red-200 bg-red-50 text-red-800 hover:bg-red-50",
    Icon: AlertTriangle,
  },
  IN_REPAIR: {
    label: "In Repair",
    className: "border-amber-200 bg-amber-50 text-amber-800 hover:bg-amber-50",
    Icon: Wrench,
  },
  RESOLVED: {
    label: "Resolved",
    className:
      "border-emerald-200 bg-emerald-50 text-emerald-800 hover:bg-emerald-50",
    Icon: CheckCircle2,
  },
};

export interface DamageStatusBadgeProps {
  status: DamageStatus;
  className?: string;
}

export function DamageStatusBadge({
  status,
  className,
}: DamageStatusBadgeProps) {
  const { label, className: toneClassName, Icon } = DAMAGE_STATUS_META[status];

  return (
    <Badge
      variant="outline"
      className={cn(
        "inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-xs font-medium",
        toneClassName,
        className
      )}
    >
      <Icon className="h-3 w-3 shrink-0" aria-hidden="true" />
      <span>{label}</span>
    </Badge>
  );
}
