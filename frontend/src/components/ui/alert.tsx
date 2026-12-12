import * as React from "react";
import { cn } from "@/lib/utils";

type AlertVariant = "info" | "warning" | "success" | "error";

const variantStyles: Record<AlertVariant, string> = {
  info: "border-[#1f1b16]/12 bg-[#efe9df]/70 text-[#1f1b16]",
  warning: "border-[#a16207]/25 bg-[#fef3c7]/55 text-[#713f12]",
  success: "border-[#15803d]/25 bg-[#dcfce7]/60 text-[#14532d]",
  error: "border-[#b91c1c]/25 bg-[#fee2e2]/65 text-[#7f1d1d]",
};

export function Alert({
  variant = "info",
  className,
  children,
  ...props
}: React.HTMLAttributes<HTMLDivElement> & { variant?: AlertVariant }) {
  return (
    <div
      role="alert"
      className={cn(
        "rounded-xl border px-4 py-3 text-sm leading-relaxed",
        variantStyles[variant],
        className
      )}
      {...props}
    >
      {children}
    </div>
  );
}
