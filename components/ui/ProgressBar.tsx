import { cn } from "@/lib/utils";

export interface ProgressBarProps {
  value: number;
  max?: number;
  label?: string;
  secondaryLabel?: string;
  className?: string;
}

/** Accessible linear progress bar styled with burnt-orange to gold gradient fill. */
export function ProgressBar({
  value,
  max = 100,
  label,
  secondaryLabel,
  className,
}: ProgressBarProps) {
  const safeMax = Math.max(1, max);
  const clamped = Math.min(safeMax, Math.max(0, value));
  const percent = (clamped / safeMax) * 100;

  return (
    <div className={cn("w-full space-y-2", className)}>
      {(label || secondaryLabel) && (
        <div className="flex items-center justify-between text-xs sm:text-sm font-medium text-ivory/70">
          <span>{label}</span>
          <span>{secondaryLabel}</span>
        </div>
      )}
      <div
        role="progressbar"
        aria-label={label || "Progress"}
        aria-valuemin={0}
        aria-valuemax={safeMax}
        aria-valuenow={clamped}
        className="h-2 w-full overflow-hidden rounded-full bg-white/10"
      >
        <div
          className="h-full rounded-full bg-[#FF8C42] transition-all duration-300 ease-out"
          style={{ width: `${percent}%` }}
        />
      </div>
    </div>
  );
}
