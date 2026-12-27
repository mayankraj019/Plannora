import { SelectHTMLAttributes, forwardRef } from "react";
import { ChevronDown } from "lucide-react";
import { cn } from "@/lib/utils";

export interface SelectOption {
  value: string;
  label: string;
  disabled?: boolean;
}

export interface SelectProps extends SelectHTMLAttributes<HTMLSelectElement> {
  options?: SelectOption[];
  placeholder?: string;
  error?: boolean;
}

/** Accessible native select dropdown styled for `#121215` / `#0b0b0c` surfaces. */
export const Select = forwardRef<HTMLSelectElement, SelectProps>(
  ({ className, options, placeholder, error = false, children, ...props }, ref) => {
    return (
      <div className="relative w-full">
        <select
          ref={ref}
          aria-invalid={error || undefined}
          className={cn(
            "flex h-12 w-full appearance-none rounded-xl border bg-[#0b0b0c] pl-4 pr-10 py-2 text-base md:text-sm text-ivory transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber focus-visible:border-amber disabled:cursor-not-allowed disabled:opacity-50 cursor-pointer",
            error ? "border-coral/70 focus-visible:ring-coral" : "border-white/15 hover:border-white/25",
            className
          )}
          {...props}
        >
          {placeholder && (
            <option value="" disabled>
              {placeholder}
            </option>
          )}
          {options
            ? options.map((opt) => (
                <option key={opt.value} value={opt.value} disabled={opt.disabled}>
                  {opt.label}
                </option>
              ))
            : children}
        </select>
        <ChevronDown
          className="pointer-events-none absolute right-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-ivory/60"
          aria-hidden="true"
        />
      </div>
    );
  }
);
Select.displayName = "Select";
