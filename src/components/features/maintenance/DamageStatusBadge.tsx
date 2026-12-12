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
    className: "border-amber-200/80 bg-[#fef6dd] text-[#a16207]",
    Icon: Clock,
  },
  VERIFIED: {
    label: "Verified",
    className: "border-rose-200/80 bg-[#feecef] text-[#be123c]",
    Icon: AlertTriangle,
  },
  IN_REPAIR: {
    label: "In Repair",
    className: "border-sky-200/80 bg-[#e5f2ff] text-[#0369a1]",
    Icon: Wrench,
  },
  RESOLVED: {
    label: "Resolved",
    className: "border-emerald-200/80 bg-[#e6f7ef] text-[#0f7a53]",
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
        "inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs font-medium",
        toneClassName,
        className
      )}
    >
      <Icon className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
      <span>{label}</span>
    </Badge>
  );
}
