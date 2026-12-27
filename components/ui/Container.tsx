import { HTMLAttributes } from "react";
import { cn } from "@/lib/utils";

export type ContainerSize = "sm" | "md" | "lg" | "xl" | "full";

export interface ContainerProps extends HTMLAttributes<HTMLElement> {
  size?: ContainerSize;
  as?: "div" | "section" | "main";
}

const CONTAINER_SIZES: Record<ContainerSize, string> = {
  sm: "max-w-2xl",
  md: "max-w-4xl",
  lg: "max-w-6xl",
  xl: "max-w-7xl",
  full: "max-w-full",
};

/** Responsive horizontal layout container aligned with Plannora spacing tokens. */
export function Container({
  size = "xl",
  as: Tag = "div",
  className,
  children,
  ...props
}: ContainerProps) {
  return (
    <Tag
      className={cn(
        "mx-auto w-full px-4 sm:px-6 lg:px-8",
        CONTAINER_SIZES[size],
        className
      )}
      {...props}
    >
      {children}
    </Tag>
  );
}
