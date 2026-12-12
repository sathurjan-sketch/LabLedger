import { cn } from "@/lib/utils";

export interface BrandLogoProps {
  size?: "sm" | "md" | "lg";
  showWordmark?: boolean;
  className?: string;
}

const ICON_BOX_SIZE: Record<"sm" | "md" | "lg", string> = {
  sm: "h-7 w-7 rounded-lg",
  md: "h-8 w-8 rounded-xl",
  lg: "h-9 w-9 rounded-xl",
};

const SVG_SIZE: Record<"sm" | "md" | "lg", string> = {
  sm: "h-4 w-4",
  md: "h-5 w-5",
  lg: "h-5 w-5",
};

const WORDMARK_SIZE: Record<"sm" | "md" | "lg", string> = {
  sm: "text-base",
  md: "text-[17px]",
  lg: "text-lg",
};

export function BrandLogo({
  size = "md",
  showWordmark = true,
  className,
}: BrandLogoProps) {
  return (
    <span className={cn("inline-flex items-center gap-2.5", className)}>
      <span
        className={cn(
          "inline-flex shrink-0 items-center justify-center border border-sky-200/80 bg-[#e0effe] text-[#0284c7] shadow-sm",
          ICON_BOX_SIZE[size]
        )}
        aria-hidden="true"
      >
        <svg
          viewBox="0 0 24 24"
          fill="none"
          xmlns="http://www.w3.org/2000/svg"
          className={SVG_SIZE[size]}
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
      {showWordmark ? (
        <span
          className={cn(
            "font-semibold tracking-tight text-slate-900",
            WORDMARK_SIZE[size]
          )}
        >
          LabLedger
        </span>
      ) : null}
    </span>
  );
}
