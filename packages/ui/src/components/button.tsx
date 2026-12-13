"use client";

import {
  cloneElement,
  forwardRef,
  isValidElement,
  type ButtonHTMLAttributes,
  type ReactElement,
} from "react";
import { Button as ButtonPrimitive } from "@base-ui/react/button";
import { cva, type VariantProps } from "class-variance-authority";
import type { IconComponent } from "#system/icon-context";
import { cn } from "#system/utils";
import { useComposedRefs } from "#system/compose-refs";
import {
  controlButtonPaddingClasses,
  controlSizeClasses,
  controlSizeRecipe,
  type ControlSize,
} from "#tokens/control-size";

const buttonSizeVariants = {
  xs: cn(controlSizeClasses.xs, controlButtonPaddingClasses.xs, "rounded-md text-label gap-1"),
  sm: cn(controlSizeClasses.sm, controlButtonPaddingClasses.sm, "rounded-md text-label gap-1"),
  md: cn(controlSizeClasses.md, controlButtonPaddingClasses.md, "rounded-lg text-body gap-1.5"),
  lg: cn(controlSizeClasses.lg, controlButtonPaddingClasses.lg, "rounded-lg text-body gap-1.5"),
  xl: cn(controlSizeClasses.xl, controlButtonPaddingClasses.xl, "rounded-lg text-body gap-2"),
} satisfies Record<ControlSize, string>;

const spinnerSizeClasses: Record<ControlSize, string> = {
  xs: "size-3",
  sm: "size-3.5",
  md: "size-4",
  lg: "size-4",
  xl: "size-[18px]",
};

const iconOnlyIconSizeClasses: Partial<Record<ControlSize, string>> = {
  xs: "[&_svg]:size-4",
  sm: "[&_svg]:size-4",
  md: "[&_svg]:size-5",
};

const buttonVariants = cva(
  [
    "group group/button relative isolate inline-flex shrink-0 items-center justify-center font-medium whitespace-nowrap outline-none cursor-pointer",
    "transition-colors duration-fast",
    "disabled:opacity-50 disabled:pointer-events-none",
    "focus-visible:ring-2 focus-visible:ring-focus-ring focus-visible:ring-offset-2 focus-visible:ring-offset-surface-base",
  ],
  {
    variants: {
      variant: {
        primary: "text-fg-on-primary-action",
        neutral: "text-fg-on-neutral-action",
        destructive: "text-fg-on-destructive-action",
        secondary: "text-fg-default",
        tertiary: "text-fg-default",
        ghost: "text-fg-muted hover:text-fg-default",
        link: "text-fg-brand underline underline-offset-2",
      },
      size: buttonSizeVariants,
      iconOnly: { true: "aspect-square p-0" },
      iconLeft: { true: "" },
      iconRight: { true: "" },
    },
    compoundVariants: [
      { size: "xs", iconLeft: true, className: "pl-1" },
      { size: "sm", iconLeft: true, className: "pl-1.5" },
      { size: "md", iconLeft: true, className: "pl-2" },
      { size: "lg", iconLeft: true, className: "pl-2.5" },
      { size: "xl", iconLeft: true, className: "pl-3" },
      { size: "xs", iconRight: true, className: "pr-1" },
      { size: "sm", iconRight: true, className: "pr-1.5" },
      { size: "md", iconRight: true, className: "pr-2" },
      { size: "lg", iconRight: true, className: "pr-2.5" },
      { size: "xl", iconRight: true, className: "pr-3" },
    ],
    defaultVariants: {
      variant: "primary",
      size: "md",
    },
  }
);

interface ButtonProps
  extends ButtonHTMLAttributes<HTMLButtonElement>,
    VariantProps<typeof buttonVariants> {
  /** When true, the given single React-element child becomes the rendered element (slot-style). */
  asChild?: boolean;
  /** Renders a square, icon-only button at the selected control size. */
  iconOnly?: boolean;
  loading?: boolean;
  leadingIcon?: IconComponent;
  trailingIcon?: IconComponent;
  /** Draw the button's border as a dashed outline. This is most useful for
   *  additive controls, such as an inactive filter. */
  dashed?: boolean;
  /** Force the visual pressed/held state. Useful when the button drives an
   *  external open piece of UI (a popover, dropdown, etc.) so it reads as
   *  engaged while the menu is showing. */
  active?: boolean;
  /** Applies a semantic status tone without changing the button hierarchy. */
  tone?: ButtonTone;
  /** Uses content-driven height and padding for multi-line or inline actions. */
  contentSized?: boolean;
  /** Applies classes to the public content wrapper inside the button. */
  contentClassName?: string;
  /** Applies classes to the public text label wrapper inside the button. */
  labelClassName?: string;
}

type ButtonTone = "default" | "warning";

const bgVariants: Record<string, string> = {
  primary: "bg-primary-action shadow-control group-hover/button:bg-primary-action-hover group-active/button:bg-primary-action-active",
  neutral: "bg-neutral-action shadow-control group-hover/button:bg-neutral-action-hover group-active/button:bg-neutral-action-active",
  destructive: "bg-destructive-action shadow-control group-hover/button:bg-destructive-action-hover group-active/button:bg-destructive-action-active",
  secondary: "bg-secondary-action group-hover/button:bg-secondary-action-hover group-active/button:bg-secondary-action-active",
  tertiary: "border border-border bg-surface-floating shadow-control group-hover/button:bg-secondary-action-hover group-active/button:bg-secondary-action-active",
  ghost: "bg-transparent group-hover/button:bg-hover group-active/button:bg-active",
  link: "bg-transparent",
};

const activeBgVariants: Record<string, string> = {
  primary: "bg-primary-action-active shadow-control",
  neutral: "bg-neutral-action-active shadow-control",
  destructive: "bg-destructive-action-active shadow-control",
  secondary: "bg-secondary-action-active",
  tertiary: "border border-border bg-secondary-action-active shadow-control",
  ghost: "bg-active",
  link: "bg-transparent",
};

type ButtonChildProps = ButtonHTMLAttributes<HTMLButtonElement> & {
  "data-slot"?: string;
  "data-tone"?: ButtonTone;
  ref?: React.Ref<HTMLButtonElement>;
  href?: string;
};

function composeChildEvents(parent: ButtonChildProps, child: ButtonChildProps) {
  const handlers: Record<string, (event: React.SyntheticEvent) => void> = {};
  for (const [key, outer] of Object.entries(parent)) {
    if (!/^on[A-Z]/.test(key) || typeof outer !== "function") continue;
    const inner = child[key as keyof ButtonChildProps];
    if (typeof inner !== "function") continue;
    handlers[key] = (event) => {
      (inner as React.ReactEventHandler)(event);
      if (!event.defaultPrevented) outer(event);
    };
  }
  return handlers;
}

function preventActivation(event: React.SyntheticEvent) {
  event.preventDefault();
  event.stopPropagation();
}

const Button = forwardRef<HTMLButtonElement, ButtonProps>(
  (
    {
      className,
      variant,
      size,
      asChild = false,
      iconOnly = false,
      loading = false,
      leadingIcon: LeadingIcon,
      trailingIcon: TrailingIcon,
      dashed = false,
      active = false,
      tone = "default",
      contentSized = false,
      contentClassName,
      labelClassName,
      disabled,
      children,
      style,
      ...props
    },
    ref
  ) => {
    // asChild: the user's element becomes the root while the button's internal
    // structure (bg layer, content wrapper, spinner, icons) survives as its
    // children — the element's own children become the label. We clone the
    // element directly instead of routing through ButtonPrimitive's `render`:
    // Base UI would bolt button semantics (role="button", Space activation)
    // onto e.g. a link, where plain-link output is wanted.
    const asChildElement =
      asChild && isValidElement(children)
        ? (children as ReactElement<ButtonChildProps>)
        : null;
    const childRef = useComposedRefs(ref, asChildElement?.props.ref);
    const label = asChildElement ? asChildElement.props.children : children;
    const resolvedSize = (size ?? "md") as ControlSize;
    const iconSize = controlSizeRecipe[resolvedSize].icon;
    const spinnerSizeClass = spinnerSizeClasses[resolvedSize];
    const resolvedVariant = variant ?? "primary";
    const bgClass = tone === "warning"
      ? active
        ? "bg-warning-action-active shadow-control"
        : "bg-warning-action shadow-control group-hover/button:bg-warning-action-hover group-active/button:bg-warning-action-active"
      : active
        ? activeBgVariants[resolvedVariant]
        : bgVariants[resolvedVariant];

    const internals = (
      <>
        <span
          aria-hidden
          data-slot="button-background"
          className={cn(
            "absolute inset-0 rounded-[inherit] transition-[background-color,transform] duration-fast group-active/button:scale-[0.98]",
            bgClass,
            dashed && "border-dashed"
          )}
        />
        <span
          data-slot="button-content"
          className={cn("relative inline-flex min-w-0 items-center justify-center gap-[inherit]", contentClassName)}
        >
          {loading ? (
            <>
              <span className="flex items-center justify-center gap-[inherit] opacity-0">
                {LeadingIcon && !iconOnly && (
                  <LeadingIcon data-slot="button-leading-icon" size={iconSize} strokeWidth={2} />
                )}
                <span data-slot="button-label" className={cn("min-w-0", labelClassName)}>{label}</span>
                {TrailingIcon && !iconOnly && (
                  <TrailingIcon data-slot="button-trailing-icon" size={iconSize} strokeWidth={2} />
                )}
              </span>
              <span className="absolute inset-0 flex items-center justify-center">
                <svg
                  className={spinnerSizeClass}
                  viewBox="0 0 24 24"
                  fill="none"
                >
                  <path
                    d="M 12 12 C 14 8.5 19 8.5 19 12 C 19 15.5 14 15.5 12 12 C 10 8.5 5 8.5 5 12 C 5 15.5 10 15.5 12 12 Z"
                    stroke="currentColor"
                    strokeWidth="1.125"
                    strokeLinecap="round"
                    pathLength="100"
                    style={{
                      strokeDasharray: "15 85",
                      animation: "spinner-move 2s linear infinite, spinner-dash 4s ease-in-out infinite",
                    }}
                  />
                </svg>
              </span>
            </>
          ) : iconOnly ? (
            <span
              data-slot="button-icon"
              className={cn(
                "[&_svg]:stroke-[1.75]",
                iconOnlyIconSizeClasses[resolvedSize]
              )}
            >
              {label}
            </span>
          ) : (
            <>
              {LeadingIcon && (
                <LeadingIcon
                  data-slot="button-leading-icon"
                  size={iconSize}
                  strokeWidth={1.75}
                />
              )}
              <span data-slot="button-label" className={cn("min-w-0", labelClassName)}>{label}</span>
              {TrailingIcon && (
                <TrailingIcon
                  data-slot="button-trailing-icon"
                  size={iconSize}
                  strokeWidth={1.75}
                />
              )}
            </>
          )}
        </span>
      </>
    );

    const variantClasses = buttonVariants({
      variant,
      size: resolvedSize,
      iconOnly,
      iconLeft: !iconOnly && !!LeadingIcon,
      iconRight: !iconOnly && !!TrailingIcon,
    });
    const rootClassName = cn(
      variantClasses,
      tone === "warning" && "text-fg-on-warning-strong",
      contentSized && "h-auto min-h-control-sm px-1.5 py-1",
      variant === "link" && "h-auto min-h-0 px-0 py-0",
      className
    );

    if (asChildElement) {
      const childProps = asChildElement.props;
      const blocked = disabled || loading || childProps.disabled;
      const isAnchor = asChildElement.type === "a";
      return cloneElement(
        asChildElement,
        {
          ...props,
          ...composeChildEvents(props, childProps),
          "data-slot": "button",
          "data-tone": tone === "default" ? undefined : tone,
          ref: childRef,
          ...(loading && { "aria-busy": true }),
          ...(blocked && {
            "aria-disabled": true,
            tabIndex: -1,
            ...(asChildElement.type === "button" && { disabled: true }),
            ...(isAnchor && { href: undefined, role: childProps.role ?? props.role ?? "link" }),
            onClickCapture: preventActivation,
            onAuxClickCapture: preventActivation,
            onKeyDownCapture: (event: React.KeyboardEvent) => {
              if (event.key === "Enter" || event.key === " ") preventActivation(event);
            },
          }),
          className: cn(
            rootClassName,
            blocked && asChildElement.type !== "button" && "cursor-not-allowed opacity-50",
            childProps.className
          ),
          style: { ...style, ...childProps.style },
        },
        internals
      );
    }

    return (
      <ButtonPrimitive
        // Base UI's `ButtonPrimitive` forwards to an HTMLButtonElement;
        // keep the public ref type narrow so consumers see the right type.
        ref={ref as React.Ref<HTMLButtonElement>}
        className={rootClassName}
        disabled={disabled || loading}
        aria-busy={loading || undefined}
        style={style}
        data-slot="button"
        data-tone={tone === "default" ? undefined : tone}
        {...props}
      >
        {internals}
      </ButtonPrimitive>
    );
  }
);

Button.displayName = "Button";

export { Button, buttonVariants };
export type { ButtonProps, ButtonTone };
