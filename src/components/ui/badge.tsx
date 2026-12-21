import * as React from "react";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/lib/utils";

const badgeVariants = cva(
  "inline-flex max-w-full items-center gap-1.5 rounded-2xl border px-2.5 py-0.5 text-xs font-medium leading-snug tracking-tight whitespace-normal sm:rounded-full sm:whitespace-nowrap",
  {
    variants: {
      variant: {
        neutral: "border-border bg-surface-muted text-muted-foreground",
        primary: "border-blue-200 bg-blue-50 text-blue-700",
        savings: "border-savings-border bg-savings-bg text-savings",
        assumption: "border-assumption-border bg-assumption-bg text-assumption",
        danger: "border-red-200 bg-danger-bg text-danger",
      },
    },
    defaultVariants: {
      variant: "neutral",
    },
  },
);

export interface BadgeProps
  extends React.HTMLAttributes<HTMLSpanElement>,
    VariantProps<typeof badgeVariants> {}

export function Badge({ className, variant, ...props }: BadgeProps) {
  return (
    <span className={cn(badgeVariants({ variant }), className)} {...props} />
  );
}
