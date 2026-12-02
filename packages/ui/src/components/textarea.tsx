"use client";

import {
  type ComponentPropsWithoutRef,
  forwardRef,
  type Ref,
  type TextareaHTMLAttributes,
} from "react";
import { Field as FieldPrimitive } from "@base-ui/react/field";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "#system/utils";

const textareaVariants = cva(
  [
    "flex w-full min-w-0 resize-y text-body text-fg-default outline-none",
    "transition-[background-color,border-color,box-shadow,color] duration-fast",
    "selection:bg-selection selection:text-fg-default placeholder:text-fg-subtle",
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
      density: {
        compact: "px-2.5 py-1.5 text-label",
        regular: "px-3 py-2 text-body",
        comfortable: "px-3.5 py-2.5 text-body",
      },
    },
    defaultVariants: {
      variant: "outline",
      density: "regular",
    },
  }
);

export interface TextareaProps
  extends TextareaHTMLAttributes<HTMLTextAreaElement>,
    VariantProps<typeof textareaVariants> {}

const Textarea = forwardRef<HTMLTextAreaElement, TextareaProps>(
  ({ className, density = "regular", variant = "outline", ...props }, ref) => {
    const controlProps = {
      ...props,
      className: cn(textareaVariants({ density, variant }), "rounded-lg", className),
      "data-density": density,
      "data-slot": "textarea",
      "data-variant": variant,
    } as ComponentPropsWithoutRef<typeof FieldPrimitive.Control>;

    return (
      <FieldPrimitive.Control
        {...controlProps}
        ref={ref as Ref<HTMLElement>}
        render={<textarea />}
      />
    );
  }
);

Textarea.displayName = "Textarea";

export { Textarea, textareaVariants };
