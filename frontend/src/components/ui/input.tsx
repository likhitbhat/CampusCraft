import * as React from "react";
import { cn } from "@/lib/utils";

export const Input = React.forwardRef<
  HTMLInputElement,
  React.InputHTMLAttributes<HTMLInputElement>
>(({ className, type, ...props }, ref) => (
  <input
    type={type}
    className={cn(
      "flex h-10 w-full rounded-lg border border-[#1f1b16]/15 bg-[#ffffff] px-3 py-2 text-sm text-[#1f1b16] placeholder:text-[#7b7266] transition-colors duration-150 focus:border-[#8f6214] focus:outline-none focus:ring-2 focus:ring-[#d9aa5b]/25 disabled:cursor-not-allowed disabled:bg-[#efe9df] disabled:opacity-60",
      className
    )}
    ref={ref}
    {...props}
  />
));
Input.displayName = "Input";

export const Textarea = React.forwardRef<
  HTMLTextAreaElement,
  React.TextareaHTMLAttributes<HTMLTextAreaElement>
>(({ className, ...props }, ref) => (
  <textarea
    className={cn(
      "flex min-h-[96px] w-full rounded-lg border border-[#1f1b16]/15 bg-[#ffffff] px-3 py-2 text-sm text-[#1f1b16] placeholder:text-[#7b7266] transition-colors duration-150 focus:border-[#8f6214] focus:outline-none focus:ring-2 focus:ring-[#d9aa5b]/25 disabled:cursor-not-allowed disabled:bg-[#efe9df] disabled:opacity-60",
      className
    )}
    ref={ref}
    {...props}
  />
));
Textarea.displayName = "Textarea";

export const Label = React.forwardRef<
  HTMLLabelElement,
  React.LabelHTMLAttributes<HTMLLabelElement>
>(({ className, ...props }, ref) => (
  <label
    ref={ref}
    className={cn("text-sm font-medium text-[#1f1b16] leading-none", className)}
    {...props}
  />
));
Label.displayName = "Label";
