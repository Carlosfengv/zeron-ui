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

const defaultBadgeLabels: Record<InlineNoticeTone, string> = {
  neutral: "Notice",
  info: "Info",
  success: "Success",
  warning: "Warning",
  danger: "Error",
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
   * Optional status badge label or custom `<Badge>` element.
   * A Badge child takes precedence. When neither is provided, the notice
   * renders a semantic status badge automatically. Pass null to omit it.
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
 * Pass a Badge child or the badge prop to supply a custom status label.
 * The default status badge is derived from the notice tone.
 * Intentionally silent to assistive technology; consumers opt into live-region semantics.
 */
const InlineNotice = forwardRef<HTMLSpanElement, InlineNoticeProps>(
  ({ variant = "subtle", tone, badge, children, className, ...props }, ref) => {
    const isEmphasized = variant === "emphasized";
    const resolvedStatus: InlineNoticeTone = tone ?? "neutral";
    const badgeVariant = isEmphasized ? "strong" : "solid";
    const badgeContent = badge === undefined ? defaultBadgeLabels[resolvedStatus] : badge;

    const leadingBadge =
      hasBadgeChild(children) || badgeContent == null || typeof badgeContent === "boolean"
        ? null
        : isBadgeElement(badgeContent) ? badgeContent : (
          <Badge
            size="sm"
            variant={badgeVariant}
            status={resolvedStatus}
            className="shrink-0"
          >
            {badgeContent}
          </Badge>
        );

    return (
      <span
        ref={ref}
        data-slot="inline-notice"
        data-variant={variant}
        data-tone={tone}
        className={cn(
          "concentric-lg inline-flex max-w-full items-start gap-1.5 rounded-lg border-hairline border-border-subtle py-1 pr-2.5 pl-1 align-middle text-body [&>[data-slot=badge]]:rounded-concentric",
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
