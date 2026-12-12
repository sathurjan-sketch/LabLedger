import type { ReactNode } from "react";
import { Box } from "lucide-react";
import { cn } from "@/lib/utils";

export interface EmptyStateProps {
  title: string;
  description: string;
  icon?: ReactNode;
  action?: ReactNode;
  className?: string;
}

export function EmptyState({
  title,
  description,
  icon,
  action,
  className,
}: EmptyStateProps) {
  return (
    <div
      className={cn(
        "overflow-hidden rounded-[8px] border border-[#E1E6ED] bg-white text-center shadow-[0_1px_2px_rgba(22,38,59,0.03)]",
        className
      )}
    >
      <div className="ll-tech-grid flex items-center justify-center border-b border-[#E1E6ED] bg-[#F3F5F8]/70 py-5">
        <div className="inline-flex h-10 w-10 items-center justify-center rounded-[6px] border border-[#E1E6ED] bg-white text-[#16263B]">
          {icon ?? <Box className="h-5 w-5 stroke-[1.75]" aria-hidden="true" />}
        </div>
      </div>

      <div className="flex flex-col items-center px-6 py-6">
        <h3 className="text-sm font-semibold text-[#172335]">{title}</h3>
        <p className="mt-1 max-w-md text-xs leading-relaxed text-[#64748B]">
          {description}
        </p>
        {action ? <div className="mt-4">{action}</div> : null}
      </div>
    </div>
  );
}
