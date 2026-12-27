import { HTMLAttributes } from "react";
import { cn } from "@/lib/utils";

/** Decorative loading placeholder block for dark stone surfaces. */
export function Skeleton({
  className,
  ...props
}: HTMLAttributes<HTMLDivElement>) {
  return (
    <div
      aria-hidden="true"
      className={cn("animate-pulse rounded-lg bg-ivory/10", className)}
      {...props}
    />
  );
}
