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
    className:
      "border-[#C18A27]/30 bg-[#C18A27]/[0.12] text-[#9A6B16] hover:bg-[#C18A27]/[0.12]",
    Icon: Clock,
  },
  VERIFIED: {
    label: "Verified",
    className:
      "border-[#C44747]/25 bg-[#C44747]/10 text-[#C44747] hover:bg-[#C44747]/10",
    Icon: AlertTriangle,
  },
  IN_REPAIR: {
    label: "In Repair",
    className:
      "border-[#C18A27]/30 bg-[#C18A27]/[0.12] text-[#9A6B16] hover:bg-[#C18A27]/[0.12]",
    Icon: Wrench,
  },
  RESOLVED: {
    label: "Resolved",
    className:
      "border-[#16835D]/25 bg-[#16835D]/10 text-[#16835D] hover:bg-[#16835D]/10",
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
        "inline-flex items-center gap-1 rounded-[4px] border px-2 py-0.5 text-[11px] font-medium",
        toneClassName,
        className
      )}
    >
      <Icon className="h-3 w-3 shrink-0" aria-hidden="true" />
      <span>{label}</span>
    </Badge>
  );
}
