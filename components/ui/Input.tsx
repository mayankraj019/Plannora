import { InputHTMLAttributes, forwardRef } from "react";
import { cn } from "@/lib/utils";

export interface InputProps extends InputHTMLAttributes<HTMLInputElement> {
  error?: boolean;
}

/** Accessible obsidian input control with burnt-orange focus ring and 48px touch target. */
export const Input = forwardRef<HTMLInputElement, InputProps>(
  ({ className, type, error = false, ...props }, ref) => {
    return (
      <input
        type={type}
        aria-invalid={error || undefined}
        className={cn(
          "flex h-12 w-full rounded-xl border bg-[#0b0b0c] px-4 py-2 text-base md:text-sm text-ivory placeholder:text-ivory/40 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber focus-visible:border-amber disabled:cursor-not-allowed disabled:opacity-50 file:border-0 file:bg-transparent file:text-sm file:font-medium",
          error ? "border-coral/70 focus-visible:ring-coral" : "border-white/15 hover:border-white/25",
          className
        )}
        ref={ref}
        {...props}
      />
    );
  }
);
Input.displayName = "Input";
