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
    className: "border-amber-300 bg-amber-50 text-amber-900",
    Icon: Clock,
  },
  VERIFIED: {
    label: "Verified",
    className: "border-rose-300 bg-rose-50 text-rose-900",
    Icon: AlertTriangle,
  },
  IN_REPAIR: {
    label: "In Repair",
    className: "border-sky-300 bg-sky-50 text-sky-900",
    Icon: Wrench,
  },
  RESOLVED: {
    label: "Resolved",
    className: "border-emerald-300 bg-emerald-50 text-emerald-900",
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
        "inline-flex items-center gap-1.5 font-medium",
        toneClassName,
        className
      )}
    >
      <Icon className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
      <span>{label}</span>
    </Badge>
  );
}
