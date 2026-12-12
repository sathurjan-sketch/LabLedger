import type { Role } from "@prisma/client";
import { GraduationCap, ShieldCheck, Wrench } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";

interface RoleMeta {
  label: string;
  className: string;
  Icon: typeof GraduationCap;
}

const ROLE_META: Readonly<Record<Role, RoleMeta>> = {
  STUDENT: {
    label: "Student",
    className:
      "border-[#E1E6ED] bg-[#F3F5F8] text-[#172335] hover:bg-[#F3F5F8]",
    Icon: GraduationCap,
  },
  LAB_ASSISTANT: {
    label: "Lab Assistant",
    className:
      "border-[#356AE6]/25 bg-[#356AE6]/10 text-[#356AE6] hover:bg-[#356AE6]/10",
    Icon: Wrench,
  },
  ADMIN: {
    label: "Admin",
    className:
      "border-[#16263B] bg-[#16263B] text-white hover:bg-[#16263B]",
    Icon: ShieldCheck,
  },
};

export interface RoleBadgeProps {
  role: Role;
  className?: string;
}

export function RoleBadge({ role, className }: RoleBadgeProps) {
  const { label, className: roleClassName, Icon } = ROLE_META[role];

  return (
    <Badge
      variant="outline"
      className={cn(
        "inline-flex items-center gap-1 rounded-[4px] border px-2 py-0.5 text-[11px] font-medium",
        roleClassName,
        className
      )}
      aria-label={`Role: ${label}`}
    >
      <Icon className="h-3 w-3 shrink-0" aria-hidden="true" />
      <span>{label}</span>
    </Badge>
  );
}
