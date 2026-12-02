"use client";

import {
  forwardRef,
  type ComponentPropsWithoutRef,
  type Ref,
} from "react";
import { Input as InputPrimitive } from "@base-ui/react/input";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "#system/utils";
import {
  controlFieldPaddingClasses,
  controlSizeClasses,
  type ControlSize,
} from "#tokens/control-size";

const inputSizeVariants = {
  xs: cn(controlSizeClasses.xs, controlFieldPaddingClasses.xs, "rounded-md text-label"),
  sm: cn(controlSizeClasses.sm, controlFieldPaddingClasses.sm, "rounded-md text-label"),
  md: cn(controlSizeClasses.md, controlFieldPaddingClasses.md, "rounded-lg text-body"),
  lg: cn(controlSizeClasses.lg, controlFieldPaddingClasses.lg, "rounded-lg text-body"),
  xl: cn(controlSizeClasses.xl, controlFieldPaddingClasses.xl, "rounded-lg text-body"),
} satisfies Record<ControlSize, string>;

const fileInputLineHeightClasses = {
  xs: "leading-5",
  sm: "leading-6",
  md: "leading-7",
  lg: "leading-8",
  xl: "leading-9",
} satisfies Record<ControlSize, string>;

const inputVariants = cva(
  [
    "flex w-full min-w-0 text-fg-default outline-none",
    "transition-[background-color,border-color,box-shadow,color] duration-fast",
    "selection:bg-selection selection:text-fg-default",
    "file:mr-2 file:inline-flex file:h-[calc(100%_-_2px)] file:items-center file:align-middle file:border-0 file:bg-transparent file:p-0 file:[font:inherit] file:text-fg-default",
    "placeholder:text-fg-subtle",
    "disabled:pointer-events-none disabled:cursor-not-allowed disabled:opacity-50",
    "focus-visible:border-focus-ring focus-visible:ring-2 focus-visible:ring-focus-ring/25",
    "aria-invalid:border-danger-border aria-invalid:hover:border-danger-border aria-invalid:focus-visible:border-danger-border aria-invalid:focus-visible:ring-2 aria-invalid:focus-visible:ring-danger-border/25",
  ],
  {
    variants: {
      variant: {
        outline: "border border-input bg-surface-floating shadow-control hover:border-input-hover",
        secondary: "border border-transparent bg-emphasis shadow-none hover:bg-secondary-action-hover focus-visible:bg-surface-floating",
        ghost: "border border-transparent bg-transparent shadow-none hover:bg-hover",
      },
      size: inputSizeVariants,
    },
    defaultVariants: {
      variant: "outline",
      size: "md",
    },
  }
);

interface InputProps
  extends Omit<ComponentPropsWithoutRef<typeof InputPrimitive>, "size">,
    VariantProps<typeof inputVariants> {}

const Input = forwardRef<HTMLInputElement, InputProps>(
  (
    {
      className,
      size = "md",
      type,
      variant = "outline",
      ...props
    },
    ref
  ) => {
    const resolvedSize = size ?? "md";

    return (
      <InputPrimitive
        ref={ref as Ref<HTMLElement>}
        className={cn(
          inputVariants({ size: resolvedSize, variant }),
          type === "file" && fileInputLineHeightClasses[resolvedSize],
          className,
        )}
        data-size={resolvedSize}
        data-slot="input"
        data-variant={variant}
        type={type}
        {...props}
      />
    );
  }
);

Input.displayName = "Input";

export { Input, inputVariants };
export type { InputProps };
