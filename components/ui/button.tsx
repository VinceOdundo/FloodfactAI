import { forwardRef } from "react";
import type { ButtonHTMLAttributes } from "react";
import { cn } from "@/lib/utils";

type Variant = "primary" | "secondary" | "outline" | "ghost" | "danger";
type Size = "sm" | "md" | "lg";

const VARIANT_CLASSES: Record<Variant, string> = {
  primary: "bg-brand-600 text-cream hover:bg-brand-700 focus-visible:outline-brand-600",
  secondary: "bg-surface-muted text-foreground hover:opacity-80 focus-visible:outline-foreground",
  outline: "border border-foreground/30 bg-transparent text-foreground hover:border-foreground focus-visible:outline-foreground",
  ghost: "bg-transparent text-foreground hover:bg-surface-muted focus-visible:outline-foreground",
  danger: "bg-verified text-white hover:opacity-90 focus-visible:outline-verified",
};

const SIZE_CLASSES: Record<Size, string> = {
  sm: "min-h-9 px-3.5 text-sm",
  md: "min-h-11 px-5 text-[0.95rem]",
  lg: "min-h-13 px-7 text-base",
};

/** The same look for links, so a link is never a button nested in an anchor. */
export const buttonClass = (variant: Variant = "primary", size: Size = "md", className?: string) =>
  cn(
    "inline-flex items-center justify-center gap-2 rounded-md font-semibold transition-colors focus-visible:outline-3 focus-visible:outline-offset-2",
    VARIANT_CLASSES[variant],
    SIZE_CLASSES[size],
    className
  );

export interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: Variant;
  size?: Size;
}

export const Button = forwardRef<HTMLButtonElement, ButtonProps>(
  ({ className, variant = "primary", size = "md", ...props }, ref) => (
    <button
      ref={ref}
      className={cn(buttonClass(variant, size), "disabled:pointer-events-none disabled:opacity-50", className)}
      {...props}
    />
  )
);
Button.displayName = "Button";
