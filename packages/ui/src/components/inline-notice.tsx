import {
  Children,
  Fragment,
  forwardRef,
  isValidElement,
  type ComponentPropsWithoutRef,
  type ReactNode,
} from "react";
import { Badge } from "#components/badge";
import { cn } from "#system/utils";

/** Visual intent for an inline notice. This does not assign an ARIA live-region role. */
export type InlineNoticeTone =
  | "neutral"
  | "info"
  | "success"
  | "warning"
  | "danger";

export type InlineNoticeVariant = "subtle" | "emphasized";

const toneClasses: Record<InlineNoticeTone, string> = {
  neutral: "bg-neutral-status-surface text-fg-neutral-status",
  info: "bg-info-surface text-fg-info",
  success: "bg-success-surface text-fg-success",
  warning: "bg-warning-surface text-fg-warning",
  danger: "bg-danger-surface text-fg-danger",
};

function isBadgeElement(node: ReactNode): boolean {
  return isValidElement<{ "data-slot"?: string }>(node) &&
    (node.type === Badge || node.props["data-slot"] === "badge");
}

function hasBadgeChild(children: ReactNode): boolean {
  return Children.toArray(children).some((child) =>
    isBadgeElement(child) ||
    (isValidElement<{ children?: ReactNode }>(child) &&
      child.type === Fragment &&
      hasBadgeChild(child.props.children))
  );
}

type InlineNoticeBaseProps = ComponentPropsWithoutRef<"span"> & {
  /**
   * Optional localized status label or custom `<Badge>` element.
   * A Badge child takes precedence.
   */
  badge?: ReactNode;
};

/**
 * Subtle notices use a quiet raised surface and let their children communicate
 * category or status. Emphasized notices require a semantic tone for the whole
 * container.
 */
export type InlineNoticeProps = InlineNoticeBaseProps &
  (
    | {
        variant?: "subtle";
        tone?: never;
      }
    | {
        variant: "emphasized";
        tone: InlineNoticeTone;
      }
  );

/**
 * A compact, composable notice that sits inside prose, rows, and other tight layouts.
 *
 * The default notice shows its content on a neutral raised surface. Add a
 * leading icon or Badge as a child, or pass the `badge` prop for a label.
 * For dynamic updates, consumers opt into live-region semantics.
 */
const InlineNotice = forwardRef<HTMLSpanElement, InlineNoticeProps>(
  ({ variant = "subtle", tone, badge, children, className, ...props }, ref) => {
    const isEmphasized = variant === "emphasized";

    const leadingBadge =
      badge == null || typeof badge === "boolean" || hasBadgeChild(children)
        ? null
        : isBadgeElement(badge) ? badge : (
          <Badge
            size="sm"
            variant={isEmphasized ? "strong" : "solid"}
            status={tone ?? "neutral"}
            className="shrink-0"
          >
            {badge}
          </Badge>
        );

    return (
      <span
        ref={ref}
        data-slot="inline-notice"
        data-variant={variant}
        data-tone={tone}
        className={cn(
          "concentric-lg inline-flex max-w-full items-start gap-1.5 rounded-lg border-hairline border-border-subtle px-2.5 py-1 align-middle text-body",
          "has-[>[data-slot=badge]:first-child]:ps-1 [&>[data-slot=badge]]:rounded-concentric",
          isEmphasized && tone
            ? toneClasses[tone]
            : "bg-surface-raised text-fg-default",
          className
        )}
        {...props}
      >
        {leadingBadge}
        {children}
      </span>
    );
  }
);

InlineNotice.displayName = "InlineNotice";

export type InlineNoticeContentProps = ComponentPropsWithoutRef<"span">;

/** The flexible message area. It may contain simple phrasing content such as links or code. */
const InlineNoticeContent = forwardRef<
  HTMLSpanElement,
  InlineNoticeContentProps
>(({ className, ...props }, ref) => (
  <span
    ref={ref}
    data-slot="inline-notice-content"
    className={cn("min-w-0 break-words", className)}
    {...props}
  />
));

InlineNoticeContent.displayName = "InlineNoticeContent";

export type InlineNoticeActionProps = ComponentPropsWithoutRef<"span">;

/** Optional trailing slot for a compact link or text action. */
const InlineNoticeAction = forwardRef<
  HTMLSpanElement,
  InlineNoticeActionProps
>(({ className, ...props }, ref) => (
  <span
    ref={ref}
    data-slot="inline-notice-action"
    className={cn(
      "inline-flex min-h-5 shrink-0 items-center font-medium",
      "[&_a]:underline [&_a]:decoration-current/35 [&_a]:underline-offset-2",
      "[&_button]:font-medium [&_button]:underline [&_button]:decoration-current/35 [&_button]:underline-offset-2",
      className
    )}
    {...props}
  />
));

InlineNoticeAction.displayName = "InlineNoticeAction";

export {
  InlineNotice,
  InlineNoticeAction,
  InlineNoticeContent,
};
