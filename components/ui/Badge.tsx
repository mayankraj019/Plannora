import { HTMLAttributes, forwardRef } from "react";
import { cn } from "@/lib/utils";

export type BadgeVariant = "amber" | "neutral" | "teal" | "coral";

export interface BadgeProps extends HTMLAttributes<HTMLDivElement> {
  variant?: BadgeVariant;
}

const BADGE_VARIANTS: Record<BadgeVariant, string> = {
  amber: "border-amber/25 bg-amber/12 text-amber",
  neutral: "border-white/15 bg-white/8 text-ivory/85",
  teal: "border-teal/25 bg-teal/12 text-teal",
  coral: "border-coral/30 bg-coral/12 text-coral",
};

/** Compact status / category pill matching the Noche Viva dark stone palette. */
export const Badge = forwardRef<HTMLDivElement, BadgeProps>(
  ({ className, variant = "amber", ...props }, ref) => (
    <div
      ref={ref}
      className={cn(
        "inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-semibold transition-colors",
        BADGE_VARIANTS[variant],
        className
      )}
      {...props}
    />
  )
);
Badge.displayName = "Badge";
