import * as React from "react";

import { cn } from "@/lib/utils";

const Input = React.forwardRef<HTMLInputElement, React.ComponentProps<"input">>(
  ({ className, type, ...props }, ref) => {
    return (
      <input
        type={type}
        className={cn(
          "flex h-9 w-full rounded-[6px] border border-[#E1E6ED] bg-white px-3 py-1 text-base text-[#172335] transition-colors file:border-0 file:bg-transparent file:text-sm file:font-medium file:text-[#172335] placeholder:text-[#64748B]/75 focus-visible:border-[#356AE6] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#356AE6]/25 disabled:cursor-not-allowed disabled:opacity-50 md:text-sm",
          className
        )}
        ref={ref}
        {...props}
      />
    );
  }
);
Input.displayName = "Input";

export { Input };
