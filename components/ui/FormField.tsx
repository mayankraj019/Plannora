import { ReactNode, TextareaHTMLAttributes, forwardRef } from "react";
import { cn } from "@/lib/utils";

export interface FormFieldProps {
  id: string;
  label: string;
  hint?: string;
  error?: string;
  required?: boolean;
  children: ReactNode;
  className?: string;
}

/** Accessible labeled form field wrapper associating label, hint, and alert error text. */
export function FormField({
  id,
  label,
  hint,
  error,
  required = false,
  children,
  className,
}: FormFieldProps) {
  return (
    <div className={cn("space-y-1.5", className)}>
      <label
        htmlFor={id}
        className="block text-xs font-medium uppercase tracking-wider text-ivory/75"
      >
        {label}
        {required && (
          <span className="ml-1 text-amber" aria-hidden="true">
            *
          </span>
        )}
      </label>
      {children}
      {hint && !error && (
        <p id={`${id}-hint`} className="text-xs text-ivory/50">
          {hint}
        </p>
      )}
      {error && (
        <p id={`${id}-error`} role="alert" className="text-xs font-medium text-coral">
          {error}
        </p>
      )}
    </div>
  );
}

export interface TextareaProps extends TextareaHTMLAttributes<HTMLTextAreaElement> {
  error?: boolean;
}

/** Obsidian multi-line text field matching `Input` tokens and focus ring. */
export const Textarea = forwardRef<HTMLTextAreaElement, TextareaProps>(
  ({ className, error = false, ...props }, ref) => (
    <textarea
      ref={ref}
      aria-invalid={error || undefined}
      className={cn(
        "flex min-h-[112px] w-full rounded-xl border bg-[#0b0b0c] px-4 py-3 text-base md:text-sm text-ivory placeholder:text-ivory/40 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber focus-visible:border-amber disabled:cursor-not-allowed disabled:opacity-50",
        error ? "border-coral/70 focus-visible:ring-coral" : "border-white/15 hover:border-white/25",
        className
      )}
      {...props}
    />
  )
);
Textarea.displayName = "Textarea";
