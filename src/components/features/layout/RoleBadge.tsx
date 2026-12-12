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
    className: "border-slate-200 bg-slate-100 text-slate-700 hover:bg-slate-100",
    Icon: GraduationCap,
  },
  LAB_ASSISTANT: {
    label: "Lab Assistant",
    className: "border-blue-200 bg-blue-50 text-blue-800 hover:bg-blue-50",
    Icon: Wrench,
  },
  ADMIN: {
    label: "Admin",
    className: "border-slate-300 bg-slate-900 text-white hover:bg-slate-900",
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
        "inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-xs font-medium",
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
