import { cn } from "@/lib/utils";

export interface BrandLogoProps {
  size?: "sm" | "md" | "lg";
  showWordmark?: boolean;
  className?: string;
}

const ICON_BOX_SIZE: Record<"sm" | "md" | "lg", string> = {
  sm: "h-6 w-6 rounded",
  md: "h-7 w-7 rounded-md",
  lg: "h-8 w-8 rounded-md",
};

const SVG_SIZE: Record<"sm" | "md" | "lg", string> = {
  sm: "h-3.5 w-3.5",
  md: "h-4 w-4",
  lg: "h-4 w-4",
};

const WORDMARK_SIZE: Record<"sm" | "md" | "lg", string> = {
  sm: "text-sm",
  md: "text-base",
  lg: "text-lg",
};

export function BrandLogo({
  size = "md",
  showWordmark = true,
  className,
}: BrandLogoProps) {
  return (
    <span className={cn("inline-flex items-center gap-2", className)}>
      <span
        className={cn(
          "inline-flex shrink-0 items-center justify-center bg-blue-700 text-white",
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
            strokeWidth="1.9"
            strokeLinejoin="round"
          />
          <path
            d="M4.2 7.5L12 12L19.8 7.5"
            stroke="currentColor"
            strokeWidth="1.9"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <path
            d="M12 12V21.1"
            stroke="currentColor"
            strokeWidth="1.9"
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
