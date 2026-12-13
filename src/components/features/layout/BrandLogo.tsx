import { cn } from "@/lib/utils";

export interface BrandLogoProps {
  size?: "sm" | "md" | "lg";
  variant?: "light" | "dark";
  showWordmark?: boolean;
  collapsed?: boolean;
  className?: string;
}

const ICON_BOX_SIZE: Record<"sm" | "md" | "lg", string> = {
  sm: "h-6 w-6 rounded-[6px]",
  md: "h-7 w-7 rounded-[6px]",
  lg: "h-8 w-8 rounded-[6px]",
};

const SVG_SIZE: Record<"sm" | "md" | "lg", string> = {
  sm: "h-3.5 w-3.5",
  md: "h-4 w-4",
  lg: "h-4 w-4",
};

const WORDMARK_SIZE: Record<"sm" | "md" | "lg", string> = {
  sm: "text-sm",
  md: "text-[15px]",
  lg: "text-base",
};

export function BrandLogo({
  size = "md",
  variant = "light",
  showWordmark = true,
  collapsed = false,
  className,
}: BrandLogoProps) {
  const isDark = variant === "dark";
  const shouldShowWordmark = showWordmark && !collapsed;

  return (
    <span
      className={cn(
        "inline-flex items-center",
        shouldShowWordmark && "gap-2.5",
        className
      )}
    >
      <span
        className={cn(
          "inline-flex shrink-0 items-center justify-center text-white",
          isDark
            ? "bg-[#356AE6] ring-1 ring-white/15"
            : "bg-[#16263B]",
          collapsed ? "h-8 w-8 rounded-[6px]" : ICON_BOX_SIZE[size]
        )}
        aria-hidden="true"
      >
        <svg
          viewBox="0 0 24 24"
          fill="none"
          xmlns="http://www.w3.org/2000/svg"
          className={collapsed ? "h-4 w-4" : SVG_SIZE[size]}
        >
          <path
            d="M12 2.75L20 7.35V16.65L12 21.25L4 16.65V7.35L12 2.75Z"
            stroke="currentColor"
            strokeWidth="1.85"
            strokeLinejoin="round"
          />
          <path
            d="M4.2 7.5L12 12L19.8 7.5"
            stroke="currentColor"
            strokeWidth="1.85"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <path
            d="M12 12V21.1"
            stroke="currentColor"
            strokeWidth="1.85"
            strokeLinecap="round"
          />
        </svg>
      </span>
      {shouldShowWordmark ? (
        <span className="flex flex-col leading-none">
          <span
            className={cn(
              "font-semibold tracking-tight",
              isDark ? "text-white" : "text-[#172335]",
              WORDMARK_SIZE[size]
            )}
          >
            LabLedger
          </span>
          {isDark ? (
            <span className="mt-0.5 font-mono text-[9px] font-medium uppercase tracking-[0.14em] text-slate-400">
              ASSET OPS
            </span>
          ) : null}
        </span>
      ) : null}
    </span>
  );
}
