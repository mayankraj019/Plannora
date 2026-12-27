"use client";
import { ButtonHTMLAttributes, forwardRef } from "react";
import { motion, HTMLMotionProps, useReducedMotion } from "framer-motion";
import { Loader2 } from "lucide-react";
import { cn } from "@/lib/utils";

export type ButtonVariant = "primary" | "secondary" | "outline" | "ghost" | "danger";
export type ButtonSize = "sm" | "md" | "lg";

export interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  size?: ButtonSize;
  loading?: boolean;
}

/**
 * Shared Noche Viva + Plannora action button with accessible focus states,
 * touch-friendly targets, loading feedback, and reduced-motion support.
 */
export const Button = forwardRef<HTMLButtonElement, ButtonProps>(
  (
    {
      className,
      variant = "primary",
      size = "md",
      loading = false,
      disabled,
      children,
      ...props
    },
    ref
  ) => {
    const prefersReducedMotion = useReducedMotion();
    const isDisabled = Boolean(disabled || loading);

    const base =
      "relative inline-flex items-center justify-center gap-2 rounded-xl font-medium transition-all duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber focus-visible:ring-offset-2 focus-visible:ring-offset-midnight disabled:opacity-50 disabled:pointer-events-none overflow-hidden cursor-pointer";

    const variants: Record<ButtonVariant, string> = {
      primary:
        "bg-[#FF8C42] text-[#0b0b0c] font-semibold shadow-sm hover:bg-[#e57c38]",
      secondary:
        "bg-[#1a1a1f] text-[#ebe1d7] border border-white/15 hover:bg-[#23232a] hover:border-amber/40",
      outline:
        "border border-amber/35 bg-transparent hover:bg-amber/10 text-amber",
      ghost:
        "bg-transparent hover:bg-white/10 text-ivory",
      danger:
        "bg-coral/15 text-coral border border-coral/35 hover:bg-coral/25",
    };

    const sizes: Record<ButtonSize, string> = {
      sm: "min-h-9 px-4 text-sm",
      md: "min-h-11 px-6 text-base",
      lg: "min-h-14 px-8 text-lg",
    };

    return (
      <motion.button
        ref={ref}
        disabled={isDisabled}
        aria-busy={loading || undefined}
        whileHover={prefersReducedMotion || isDisabled ? undefined : { scale: 1.02, y: -1 }}
        whileTap={prefersReducedMotion || isDisabled ? undefined : { scale: 0.98 }}
        transition={{ type: "spring", stiffness: 420, damping: 24 }}
        className={cn(base, variants[variant], sizes[size], className)}
        {...(props as HTMLMotionProps<"button">)}
      >
        {loading && <Loader2 className="h-4 w-4 animate-spin shrink-0" aria-hidden="true" />}
        {children}
      </motion.button>
    );
  }
);
Button.displayName = "Button";
