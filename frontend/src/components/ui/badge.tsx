import * as React from "react";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/lib/utils";

const badgeVariants = cva(
  "inline-flex items-center gap-1.5 rounded-md px-2 py-0.5 text-xs font-normal font-mono tabular transition-colors",
  {
    variants: {
      variant: {
        default: "bg-[#efe9df] text-[#5e554a] border border-[#1f1b16]/10",
        navy: "bg-[#161923] text-[#f4efe6] border border-[#f4efe6]/10",
        brass: "bg-[#d9aa5b]/15 text-[#7a5210] border border-[#8f6214]/20",
        cyan: "bg-[#efe9df] text-[#1f1b16] border border-[#1f1b16]/12",
        amber: "bg-[#fef3c7]/70 text-[#854d0e] border border-[#a16207]/20",
        emerald: "bg-[#dcfce7]/70 text-[#166534] border border-[#15803d]/20",
        indigo: "bg-[#efe9df] text-[#1f1b16] border border-[#1f1b16]/15",
        red: "bg-[#fee2e2]/70 text-[#991b1b] border border-[#b91c1c]/20",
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
