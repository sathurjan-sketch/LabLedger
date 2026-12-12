import * as React from "react";
import { cva, type VariantProps } from "class-variance-authority";

import { cn } from "@/lib/utils";

const badgeVariants = cva(
  "inline-flex items-center rounded-[4px] border px-2 py-0.5 text-[11px] font-medium transition-colors focus:outline-none focus:ring-2 focus:ring-[#356AE6]/25 focus:ring-offset-1",
  {
    variants: {
      variant: {
        default: "border-transparent bg-[#356AE6] text-white",
        secondary: "border-[#E1E6ED] bg-[#F3F5F8] text-[#172335]",
        destructive: "border-[#C44747]/25 bg-[#C44747]/10 text-[#C44747]",
        outline: "border-[#E1E6ED] text-[#172335]",
      },
    },
    defaultVariants: {
      variant: "default",
    },
  }
);

export interface BadgeProps
  extends React.HTMLAttributes<HTMLDivElement>,
    VariantProps<typeof badgeVariants> {}

function Badge({ className, variant, ...props }: BadgeProps) {
  return (
    <div className={cn(badgeVariants({ variant }), className)} {...props} />
  );
}

export { Badge, badgeVariants };
