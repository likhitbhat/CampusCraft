import * as React from "react";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/lib/utils";

const badgeVariants = cva(
  "inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-semibold transition-colors",
  {
    variants: {
      variant: {
        default: "bg-slate-100 text-slate-800 border border-slate-200",
        navy: "bg-blue-950 text-white",
        cyan: "bg-cyan-50 text-cyan-800 border border-cyan-200",
        amber: "bg-amber-50 text-amber-800 border border-amber-200",
        emerald: "bg-emerald-50 text-emerald-800 border border-emerald-200",
        indigo: "bg-indigo-50 text-indigo-800 border border-indigo-200",
        red: "bg-red-50 text-red-700 border border-red-200",
      },
    },
    defaultVariants: {
      variant: "default",
    },
  }
);

export interface BadgeProps
  extends React.HTMLAttributes<HTMLSpanElement>,
    VariantProps<typeof badgeVariants> {}

export function Badge({ className, variant, ...props }: BadgeProps) {
  return <span className={cn(badgeVariants({ variant }), className)} {...props} />;
}
