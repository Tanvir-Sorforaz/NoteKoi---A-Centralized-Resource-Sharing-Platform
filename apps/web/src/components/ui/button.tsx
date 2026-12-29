"use client";

import { Slot } from "@radix-ui/react-slot";
import { cva, type VariantProps } from "class-variance-authority";
import type * as React from "react";
import { cn } from "@/lib/utils";

const buttonVariants = cva(
  "inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-full text-[14px] font-semibold leading-none transition-[transform,background-color,border-color,color,box-shadow] duration-[120ms] ease-[cubic-bezier(0.2,0,0,1)] active:scale-[0.95] motion-reduce:active:scale-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--primary-c)] focus-visible:ring-offset-2 focus-visible:ring-offset-[var(--app)] disabled:pointer-events-none disabled:opacity-50 [&_svg]:size-4 [&_svg]:shrink-0",
  {
    variants: {
      variant: {
        default: "bg-[var(--primary-c)] text-[var(--primary-on)] hover:bg-[var(--primary-hover)]",
        destructive: "bg-[var(--danger-c)] text-white dark:text-[#17213A] hover:opacity-92",
        outline: "border border-[var(--control)] bg-[var(--panel)] text-[var(--ink)] hover:bg-[var(--app)]",
        secondary: "border border-[var(--control)] bg-[var(--panel)] text-[var(--ink)] hover:bg-[var(--app)]",
        ghost: "text-[var(--text-2)] hover:bg-[var(--app)] hover:text-[var(--ink)]",
        link: "text-[var(--primary-c)] underline-offset-4 hover:underline",
      },
      size: {
        default: "min-h-[44px] px-[18px] py-2",
        sm: "min-h-[38px] px-4 py-1.5 text-[13px]",
        lg: "min-h-[48px] px-6 py-2.5 text-[15px]",
        icon: "h-[44px] w-[44px]",
      },
    },
    defaultVariants: { variant: "default", size: "default" },
  },
);

export type ButtonProps = React.ComponentProps<"button"> &
  VariantProps<typeof buttonVariants> & { asChild?: boolean };

export function Button({ className, variant, size, asChild = false, ...props }: ButtonProps) {
  const Component = asChild ? Slot : "button";

  return <Component className={cn(buttonVariants({ variant, size, className }))} {...props} />;
}

export { buttonVariants };
