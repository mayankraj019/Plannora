"use client";

import Link from "next/link";
import { ReactNode } from "react";
import { ArrowLeft } from "lucide-react";
import { cn } from "@/lib/utils";

export interface AppHeaderProps {
  backHref?: string;
  backLabel?: string;
  rightSlot?: ReactNode;
  className?: string;
}

/**
 * Reusable dark-stone top navigation bar aligned with the Montserrat lowercase
 * aesthetic for inner Plannora routes.
 */
export function AppHeader({
  backHref = "/",
  backLabel = "home",
  rightSlot,
  className,
}: AppHeaderProps) {
  return (
    <header
      className={cn(
        "plannora-glass sticky top-0 z-[var(--z-header,50)] w-full border-b border-white/10 font-noche-nav",
        className
      )}
    >
      <div className="mx-auto flex min-h-16 max-w-7xl items-center justify-between gap-4 px-4 sm:px-6 lg:px-8">
        <Link
          href={backHref}
          className="inline-flex min-h-11 items-center gap-2 text-xs sm:text-sm tracking-[0.02em] lowercase text-ivory/80 hover:text-ivory transition-colors"
        >
          <ArrowLeft className="h-4 w-4 text-amber shrink-0" aria-hidden="true" />
          <span>{backLabel}</span>
        </Link>

        <Link
          href="/"
          aria-label="Plannora home"
          className="inline-flex min-h-11 items-center justify-center font-display text-base sm:text-lg font-bold tracking-tight text-ivory hover:opacity-85 transition-opacity"
        >
          Plan<span className="text-amber">nora</span>
        </Link>

        <div className="flex items-center justify-end gap-3 min-w-[72px]">
          {rightSlot}
        </div>
      </div>
    </header>
  );
}
