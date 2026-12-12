import * as React from "react";
import { cn } from "@/lib/utils";

type AlertVariant = "info" | "warning" | "success" | "error";

const variantStyles: Record<AlertVariant, string> = {
  info: "border-cyan-200 bg-cyan-50/70 text-cyan-950",
  warning: "border-amber-200 bg-amber-50/80 text-amber-950",
  success: "border-emerald-200 bg-emerald-50/80 text-emerald-950",
  error: "border-red-200 bg-red-50/80 text-red-900",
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
