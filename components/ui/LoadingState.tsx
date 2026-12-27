import { Loader2 } from "lucide-react";
import { cn } from "@/lib/utils";

export interface LoadingStateProps {
  label?: string;
  description?: string;
  className?: string;
}

/** Accessible status indicator for async page and panel loading states. */
export function LoadingState({
  label = "Loading...",
  description,
  className,
}: LoadingStateProps) {
  return (
    <div
      role="status"
      aria-live="polite"
      className={cn(
        "flex flex-col items-center justify-center gap-3 py-12 text-center",
        className
      )}
    >
      <Loader2 className="h-7 w-7 animate-spin text-amber" aria-hidden="true" />
      <p className="text-sm font-medium text-ivory">{label}</p>
      {description && <p className="max-w-sm text-xs text-ivory/60">{description}</p>}
    </div>
  );
}
