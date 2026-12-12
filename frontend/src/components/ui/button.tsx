import * as React from "react";
import { Slot } from "@radix-ui/react-slot";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/lib/utils";

const buttonVariants = cva(
  "inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-lg transition-[color,background-color,border-color,transform] duration-150 ease-[cubic-bezier(0.22,1,0.36,1)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#8f6214] focus-visible:ring-offset-2 focus-visible:ring-offset-[#f7f4ee] active:scale-[0.98] disabled:pointer-events-none disabled:opacity-50 cursor-pointer",
  {
    variants: {
      variant: {
        default: "bg-[#1f1b16] text-[#f7f4ee] hover:bg-[#332c24]",
        navy: "bg-[#161923] text-[#f4efe6] hover:bg-[#252a38] shadow-[inset_0_1px_0_rgba(255,255,255,0.1)]",
        accent:
          "bg-[#d9aa5b] text-[#161923] hover:bg-[#c89643] shadow-[inset_0_1px_0_rgba(255,255,255,0.28)]",
        outline:
          "border border-[#1f1b16]/15 bg-[#fdfbf7] text-[#1f1b16] hover:bg-[#efe9df]",
        "dark-outline":
          "border border-[#f4efe6]/15 bg-[#1c202c] text-[#f4efe6] hover:bg-[#252a38]",
        ghost: "text-[#5e554a] hover:bg-[#efe9df] hover:text-[#1f1b16]",
        "dark-ghost": "text-[#b3b6c2] hover:bg-[#252a38] hover:text-[#f4efe6]",
        destructive: "bg-[#b91c1c] text-[#fdfbf7] hover:bg-[#991b1b]",
        whatsapp:
          "bg-[#15803d] text-[#fdfbf7] hover:bg-[#166534] shadow-[inset_0_1px_0_rgba(255,255,255,0.12)]",
      },
      size: {
        default: "h-9 px-4 button-md",
        sm: "h-8 px-3 button-sm",
        lg: "h-11 px-5 button-lg",
        icon: "h-9 w-9",
      },
    },
    defaultVariants: {
      variant: "default",
      size: "default",
    },
  }
);

export interface ButtonProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement>,
    VariantProps<typeof buttonVariants> {
  asChild?: boolean;
}

export const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  ({ className, variant, size, asChild = false, ...props }, ref) => {
    const Comp = asChild ? Slot : "button";
    return (
      <Comp
        className={cn(buttonVariants({ variant, size, className }))}
        ref={ref}
        {...props}
      />
    );
  }
);
Button.displayName = "Button";
