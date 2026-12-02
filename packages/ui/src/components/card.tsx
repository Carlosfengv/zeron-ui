"use client";

import {
  Children,
  cloneElement,
  createContext,
  forwardRef,
  isValidElement,
  useContext,
  useEffect,
  useMemo,
  useRef,
  type HTMLAttributes,
  type ReactElement,
  type ReactNode,
} from "react";
import { motion, AnimatePresence } from "motion/react";
import { cn } from "#system/utils";
import { spring } from "#system/springs";
import { useIcon, type IconComponent } from "#system/icon-context";
import { useProximityHover } from "#hooks/use-proximity-hover";

// ---------------------------------------------------------------------------
// Card is shadcn/ui's compositional card — the same parts and `data-slot`
// contract (Card, CardHeader, CardTitle, CardDescription, CardAction,
// CardContent, CardFooter) — with the Zeron Design layer on top:
// design tokens, a weight-animated title, and a sibling CardGroup that owns
// layout (stacked list, inline rows, or grid) plus the magnetic proximity
// highlight that previews where a click will land.
//
// Unlike stock shadcn, cards use the themeable card background token while
// remaining borderless by default. They lean on hairline dividers / the
// proximity highlight rather than a drawn frame. A Card renders fine on its
// own; inside a CardGroup it registers itself so the group's highlight can
// find it.
// ---------------------------------------------------------------------------

type CardOrientation = "card" | "inline";
type CardBorder = "none" | "outlined";

// ── Group context ────────────────────────────────────────

interface CardGroupContextValue {
  registerItem: (index: number, element: HTMLElement | null) => void;
  activeIndex: number | null;
  /** Index of the persistently-selected card, or -1. Its neighbours drop the
   *  hairline that would otherwise cut across the selection fill. */
  selectedIndex: number;
  orientation: CardOrientation;
  columns: number;
  count: number;
  /** Individual cards carry their own border/tile shape (separated grids). */
  separated: boolean;
  /** Inner hairline dividers are drawn between adjacent cards. */
  divided: boolean;
  outlined: boolean;
  proximityHover: boolean;
}

const CardGroupContext = createContext<CardGroupContextValue | null>(null);

// ── Per-card context ─────────────────────────────────────
// Lets the compositional parts (title, header, footer…) adapt to the card
// they're inside without threading props: the title reads `emphasized` to
// animate its weight; parts read `orientation` to switch padding/flow.

interface CardContextValue {
  emphasized: boolean;
  orientation: CardOrientation;
  clickable: boolean;
  /** An inline card holding a full CardImage centres its text + actions in a
   *  column beside the image, so the footer drops below the text (hugged and
   *  vertically centred) instead of trailing to the right. */
  hasImage: boolean;
}

const CardContext = createContext<CardContextValue>({
  emphasized: false,
  orientation: "card",
  clickable: false,
  hasImage: false,
});

// ── CardGroup ────────────────────────────────────────────

interface CardGroupProps extends Omit<HTMLAttributes<HTMLDivElement>, "onDrag"> {
  /** How each card lays its own content out.
   *  "card" — stacked vertically (media/header on top). "inline" — a
   *  horizontal row (leading media, trailing footer), like a Table row.
   *  @default "card" */
  orientation?: CardOrientation;
  /** Number of grid columns. >1 enables 2-D proximity across rows and columns.
   *  @default 1 */
  columns?: number;
  /** "none" — borderless (default), separated only by subtle dividers.
   *  "outlined" — draws a border: one shared frame when grouped, or one per
   *  card when `separated`. @default "none" */
  border?: CardBorder;
  /** Split the group into individually-shaped cards with a gap between them
   *  (a grid of tiles) instead of one continuous divided block. @default false */
  separated?: boolean;
  /** Enable the magnetic proximity-hover highlight. @default true */
  proximityHover?: boolean;
}

const CardGroup = forwardRef<HTMLDivElement, CardGroupProps>(
  (
    {
      orientation = "card",
      columns = 1,
      border = "none",
      separated = false,
      proximityHover = true,
      className,
      style,
      children,
      ...props
    },
    ref
  ) => {
    const containerRef = useRef<HTMLDivElement>(null);

    // >1 column wraps into a grid, where nearest-item must be resolved in two
    // dimensions; a single column is a plain vertical list.
    const axis = columns > 1 ? "xy" : "y";
    const {
      activeIndex,
      itemRects,
      sessionRef,
      handlers,
      registerItem,
      measureItems,
    } = useProximityHover(containerRef, { axis });

    // Assign each valid child a stable proximity index so callers never thread
    // one through by hand (Table asks for it; here the group owns it).
    const childArray = Children.toArray(children).filter(isValidElement);
    const count = childArray.length;
    const indexed = childArray.map((child, i) =>
      cloneElement(child as ReactElement<{ index?: number }>, { index: i })
    );
    // Which card is selected — so its neighbours can drop the divider that
    // would otherwise slice through the selection fill.
    const selectedIndex = childArray.findIndex(
      (child) => (child.props as { selected?: boolean }).selected
    );

    useEffect(() => {
      measureItems();
    }, [measureItems, count, columns, orientation, separated, border]);

    const outlined = border === "outlined";
    const divided = !separated;

    const contextValue = useMemo<CardGroupContextValue>(
      () => ({
        registerItem,
        activeIndex,
        selectedIndex,
        orientation,
        columns,
        count,
        separated,
        divided,
        outlined,
        proximityHover,
      }),
      [
        registerItem,
        activeIndex,
        selectedIndex,
        orientation,
        columns,
        count,
        separated,
        divided,
        outlined,
        proximityHover,
      ]
    );

    const activeRect =
      proximityHover && !separated && activeIndex !== null ? itemRects[activeIndex] : null;

    return (
      <CardGroupContext.Provider value={contextValue}>
        <div
          ref={(node) => {
            (containerRef as React.MutableRefObject<HTMLDivElement | null>).current =
              node;
            if (typeof ref === "function") ref(node);
            else if (ref)
              (ref as React.MutableRefObject<HTMLDivElement | null>).current = node;
          }}
          {...props}
          data-slot="card-group"
          data-orientation={orientation}
          className={cn(
            "relative grid",
            !separated && "bg-card rounded-xl",
            // A shared frame clips the highlight + dividers to its rounded
            // corners; separated tiles clip themselves.
            outlined && !separated && `border border-border-subtle overflow-hidden rounded-xl`,
            separated ? "gap-2" : "gap-0",
            className
          )}
          style={{
            gridTemplateColumns: `repeat(${Math.max(1, columns)}, minmax(0, 1fr))`,
            ...style,
          }}
          onMouseEnter={proximityHover && !separated ? handlers.onMouseEnter : undefined}
          onMouseMove={proximityHover && !separated ? handlers.onMouseMove : undefined}
          onMouseLeave={proximityHover && !separated ? handlers.onMouseLeave : undefined}
        >
          {/* Proximity highlight — for seamless (non-separated) groups only,
              so the sliding layer never crosses or flashes inside a gap between
              separated cards. */}
          <AnimatePresence>
            {activeRect && (
              <motion.div
                key={sessionRef.current}
                aria-hidden
                className={cn("pointer-events-none absolute left-0 top-0 z-base bg-hover", "rounded-xl")}
                initial={{
                  opacity: 0,
                  x: activeRect.left,
                  y: activeRect.top,
                  width: activeRect.width,
                  height: activeRect.height,
                }}
                animate={{
                  opacity: 1,
                  x: activeRect.left,
                  y: activeRect.top,
                  width: activeRect.width,
                  height: activeRect.height,
                }}
                exit={{ opacity: 0, transition: spring.fast.exit }}
                transition={{ ...spring.fast, opacity: { duration: spring.fast.duration } }}
              />
            )}
          </AnimatePresence>

          {indexed}
        </div>
      </CardGroupContext.Provider>
    );
  }
);

CardGroup.displayName = "CardGroup";

// ── Card ─────────────────────────────────────────────────

interface CardProps extends Omit<HTMLAttributes<HTMLDivElement>, "onClick"> {
  /** Makes the whole card an interactive target; proximity hover previews it.
   *  Renders a stretched link when `href` is set, else a stretched button. */
  onClick?: () => void;
  href?: string;
  /**
   * Optional framework-specific link renderer. The default remains a native
   * anchor so the component has no router dependency; applications can inject
   * their router's Link to keep in-app navigation client-side.
   */
  renderLink?: (props: {
    "aria-label"?: string;
    className: string;
    href: string;
    onClick?: () => void;
    rel?: string;
    target?: string;
  }) => ReactNode;
  external?: boolean;
  /** Accessible name for the stretched link/button when the whole card is
   *  clickable (the card's visible title isn't wired up automatically). */
  label?: string;
  /** Persistent selected state, on top of the transient proximity hover. */
  selected?: boolean;
  disabled?: boolean;
  /** Shows a dismiss (✕) button in the corner. */
  dismissible?: boolean;
  onDismiss?: () => void;
  /** Injected by CardGroup — do not set by hand. */
  index?: number;
}

const Card = forwardRef<HTMLDivElement, CardProps>(
  (
    {
      onClick,
      href,
      renderLink,
      external,
      label,
      selected = false,
      disabled = false,
      dismissible = false,
      onDismiss,
      index,
      className,
      children,
      ...props
    },
    ref
  ) => {
    const internalRef = useRef<HTMLDivElement>(null);
    const group = useContext(CardGroupContext);
    const XIcon = useIcon("x");

    const orientation = group?.orientation ?? "card";
    const columns = group?.columns ?? 1;
    const count = group?.count ?? 1;
    const separated = group?.separated ?? true;
    const divided = group?.divided ?? false;
    const outlined = group?.outlined ?? false;
    const activeIndex = group?.activeIndex ?? null;
    const selectedIndex = group?.selectedIndex ?? -1;

    // Depend on the stable registerItem callback, not the whole group context —
    // the context object's identity changes on every proximity/selection frame,
    // which would otherwise re-register every card each frame.
    const registerItem = group?.registerItem;
    useEffect(() => {
      if (index === undefined || !registerItem) return;
      registerItem(index, internalRef.current);
      return () => registerItem(index, null);
    }, [index, registerItem]);

    // Divider geometry: draw a hairline toward the neighbour below / to the
    // right, but drop it next to the active OR selected card so the highlight
    // and selection fill read clean (the same trick Table uses on row borders).
    const col = index !== undefined ? index % columns : 0;
    const hasBelow = index !== undefined && index + columns < count;
    const hasRight =
      index !== undefined && col < columns - 1 && index + 1 < count;
    const self = index ?? -1;
    const touchesBelow = (i: number) => i === self || i === self + columns;
    const touchesRight = (i: number) => i === self || i === self + 1;
    const showBottom =
      divided &&
      hasBelow &&
      !(touchesBelow(activeIndex ?? -1) || touchesBelow(selectedIndex));
    const showRight =
      divided &&
      hasRight &&
      !(touchesRight(activeIndex ?? -1) || touchesRight(selectedIndex));

    const isInline = orientation === "inline";
    // An inline card with a full-bleed image reflows so its actions stack under
    // the text (see the body wrapper below + CardHeader/CardFooter). Match the
    // image child by identity OR displayName so detection and the split below
    // agree even when module identity drifts (e.g. HMR duplication).
    const isCardImage = (child: ReactNode) =>
      isValidElement(child) &&
      (child.type === CardImage ||
        (child.type as { displayName?: string })?.displayName === "CardImage");
    const hasImage = Children.toArray(children).some(isCardImage);
    const inlineImage = isInline && hasImage;
    const clickable = !!href || !!onClick;
    // Title weight follows the persistent selected state only — proximity hover
    // previews via the highlight fill, not by bolding the label.
    const emphasized = selected;

    // A standalone card (no group) is its own tile — always rounded + clipped.
    // Separated cards also own their shape because Card now always paints a
    // background surface; without rounding, that surface leaks past rounded
    // children. A card in a continuous block still leans on the shared group
    // frame for both its shape and clipping.
    const tileShape = !group
      ? cn("rounded-xl", "overflow-hidden")
      : separated
        ? cn(
            "rounded-xl",
            "overflow-hidden",
            outlined && "border border-border-subtle"
          )
        : "";

    // Stretched overlay makes the whole card the click target while keeping
    // action buttons (higher z) independently clickable — the accessible
    // alternative to nesting interactive elements inside a button/anchor. A
    // disabled card drops the overlay entirely so it can't be tabbed to or
    // activated by keyboard (pointer-events-none only blocks the mouse).
    const overlay = clickable && !disabled ? (
      href ? (
        renderLink?.({
          href,
          onClick,
          target: external ? "_blank" : undefined,
          rel: external ? "noopener noreferrer" : undefined,
          "aria-label": label,
          className: "absolute inset-0 z-raised outline-none focus-visible:ring-1 focus-visible:ring-focus-ring rounded-[inherit]",
        }) ?? <a
          href={href}
          onClick={onClick}
          target={external ? "_blank" : undefined}
          rel={external ? "noopener noreferrer" : undefined}
          aria-label={label}
          className="absolute inset-0 z-raised outline-none focus-visible:ring-1 focus-visible:ring-focus-ring rounded-[inherit]"
        />
      ) : (
        <button
          type="button"
          onClick={onClick}
          aria-label={label}
          aria-pressed={selected || undefined}
          className="absolute inset-0 z-raised outline-none focus-visible:ring-1 focus-visible:ring-focus-ring rounded-[inherit]"
        />
      )
    ) : null;

    const cardContext = useMemo<CardContextValue>(
      () => ({ emphasized, orientation, clickable, hasImage }),
      [emphasized, orientation, clickable, hasImage]
    );

    // Inline image cards wrap their non-image parts in a centred column so the
    // title, description, and actions hug together and sit vertically centred
    // against the image instead of stretching to its full height.
    let body: ReactNode = children;
    if (inlineImage) {
      const parts = Children.toArray(children);
      const image = parts.find(isCardImage);
      const rest = parts.filter((part) => part !== image);
      body = (
        <>
          {image}
          <div className="flex min-w-0 flex-1 flex-col justify-center gap-2 py-3.5 pr-4">
            {rest}
          </div>
        </>
      );
    }

    return (
      <CardContext.Provider value={cardContext}>
        <div
          ref={(node) => {
            (internalRef as React.MutableRefObject<HTMLDivElement | null>).current =
              node;
            if (typeof ref === "function") ref(node);
            else if (ref)
              (ref as React.MutableRefObject<HTMLDivElement | null>).current = node;
          }}
          data-slot="card"
          data-proximity-index={index}
          data-selected={selected || undefined}
          data-orientation={orientation}
          aria-disabled={disabled || undefined}
          className={cn(
            "group/card relative z-content min-w-0 min-h-[60px] bg-card",
            group && !separated && "bg-transparent",
            inlineImage
              ? // Image on the left; the text + actions ride in a centred
                // column beside it (see the wrapper in the body below).
                "flex flex-row items-center gap-3"
              : isInline
                ? "flex flex-row items-center gap-3 pl-4"
                : "flex flex-col pb-4",
            // Standalone (no group) cards can't lean on the group highlight, so
            // they carry their own hover tint when interactive.
            !group && clickable && !disabled && "transition-colors duration-fast hover:bg-hover",
            tileShape,
            disabled && "opacity-50 pointer-events-none",
            className
          )}
          {...props}
        >
          {group && separated && group.proximityHover && !disabled && (
            <span
              aria-hidden
              className="pointer-events-none absolute inset-0 z-underlay rounded-[inherit] bg-hover opacity-0 transition-opacity duration-fast group-hover/card:opacity-100"
            />
          )}
          {/* Persistent selected fill + dividers sit behind the static content
              (z-underlay); the stretched overlay (z-raised) sits above content so the
              whole card is clickable, and actions/dismiss (z-action) rise above the
              overlay to stay independently interactive. */}
          {selected && (
            <span
              aria-hidden
              className={cn("absolute inset-0 z-underlay bg-active pointer-events-none", "rounded-xl")}
            />
          )}

          {/* Dividers between borderless neighbours. Where both hairlines meet,
              the vertical one stops 1px short so the horizontal hairline owns
              the crossing pixel — two 60% lines would otherwise stack there and
              read brighter than the rest of the grid. */}
          {showBottom && (
            <span
              aria-hidden
              className="absolute inset-x-0 bottom-0 h-px bg-border-subtle pointer-events-none z-underlay"
            />
          )}
          {showRight && (
            <span
              aria-hidden
              className={cn(
                "absolute top-0 right-0 w-px bg-border-subtle pointer-events-none z-underlay",
                showBottom ? "bottom-px" : "bottom-0"
              )}
            />
          )}

          {overlay}

          {body}

          {/* Dismiss control sits above the stretched overlay. */}
          {dismissible && (
            <button
              type="button"
              onClick={onDismiss}
              aria-label="Dismiss"
              className={cn(
                "absolute right-2 top-2 z-action flex h-control-sm w-7 items-center justify-center text-fg-muted hover:text-fg-default hover:bg-hover cursor-pointer outline-none transition-colors duration-fast focus-visible:ring-1 focus-visible:ring-focus-ring",
                "rounded-lg"
              )}
            >
              <XIcon size={15} strokeWidth={1.5} />
            </button>
          )}
        </div>
      </CardContext.Provider>
    );
  }
);

Card.displayName = "Card";

// ── CardHeader ───────────────────────────────────────────
// shadcn's header grid: title + description stack, with CardAction pinned to
// the top-right column. In an inline card it becomes the flexible text column
// between the leading media and trailing footer.

const CardHeader = forwardRef<HTMLDivElement, HTMLAttributes<HTMLDivElement>>(
  ({ className, ...props }, ref) => {
    const { orientation, hasImage } = useContext(CardContext);
    const inlineImage = orientation === "inline" && hasImage;
    return (
      <div
        ref={ref}
        data-slot="card-header"
        className={cn(
          "grid auto-rows-min items-start gap-1 has-data-[slot=card-action]:grid-cols-[1fr_auto]",
          inlineImage
            ? "min-w-0"
            : orientation === "inline"
              ? "min-w-0 flex-1 py-3.5"
              : "px-4 pt-4",
          className
        )}
        {...props}
      />
    );
  }
);

CardHeader.displayName = "CardHeader";

// ── CardTitle ────────────────────────────────────────────

const CardTitle = forwardRef<HTMLSpanElement, HTMLAttributes<HTMLSpanElement>>(
  ({ className, children, ...props }, ref) => {
    const { emphasized } = useContext(CardContext);
    // Reserve width with generated content only for primitive text. Cloning
    // arbitrary children would duplicate Badge/Button trees in the DOM.
    const reservedTitle =
      typeof children === "string" || typeof children === "number"
        ? String(children)
        : undefined;

    return (
      <span
        ref={ref}
        data-slot="card-title"
        className={cn(
          "inline-grid text-body",
          reservedTitle !== undefined &&
            "after:pointer-events-none after:col-start-1 after:row-start-1 after:invisible after:font-semibold after:content-[attr(data-title)]",
          className
        )}
        {...props}
        data-title={reservedTitle}
      >
        <span
          className={cn(
            "col-start-1 row-start-1 text-fg-default transition-[font-weight] duration-fast motion-reduce:transition-none",
            emphasized ? "font-semibold" : "font-medium"
          )}
        >
          {children}
        </span>
      </span>
    );
  }
);

CardTitle.displayName = "CardTitle";

// ── CardDescription ──────────────────────────────────────

const CardDescription = forwardRef<
  HTMLParagraphElement,
  HTMLAttributes<HTMLParagraphElement>
>(({ className, ...props }, ref) => (
  <p
    ref={ref}
    data-slot="card-description"
    className={cn("text-body text-fg-muted", className)}
    {...props}
  />
));

CardDescription.displayName = "CardDescription";

// ── CardAction ───────────────────────────────────────────
// Pinned to the header's top-right column (shadcn's slot). Sits above the
// stretched overlay so any control inside stays independently clickable.

const CardAction = forwardRef<HTMLDivElement, HTMLAttributes<HTMLDivElement>>(
  ({ className, ...props }, ref) => (
    <div
      ref={ref}
      data-slot="card-action"
      className={cn(
        "relative z-action col-start-2 row-span-2 row-start-1 self-start justify-self-end",
        className
      )}
      {...props}
    />
  )
);

CardAction.displayName = "CardAction";

// ── CardContent ──────────────────────────────────────────

const CardContent = forwardRef<HTMLDivElement, HTMLAttributes<HTMLDivElement>>(
  ({ className, ...props }, ref) => {
    const { orientation } = useContext(CardContext);
    return (
      <div
        ref={ref}
        data-slot="card-content"
        className={cn(orientation === "inline" ? "" : "px-4 pt-3", className)}
        {...props}
      />
    );
  }
);

CardContent.displayName = "CardContent";

// ── CardFooter ───────────────────────────────────────────
// Actions row. Rises above the stretched overlay (z-action) so buttons stay
// clickable. In an inline card it becomes the trailing, right-aligned slot.

const CardFooter = forwardRef<HTMLDivElement, HTMLAttributes<HTMLDivElement>>(
  ({ className, ...props }, ref) => {
    const { orientation, hasImage } = useContext(CardContext);
    const inlineImage = orientation === "inline" && hasImage;
    return (
      <div
        ref={ref}
        data-slot="card-footer"
        className={cn(
          "relative z-action flex items-center gap-1",
          inlineImage
            ? // Under the text, left-aligned in natural order (the inline
              // wrapper owns the spacing).
              "flex-wrap"
            : orientation === "inline"
              ? "shrink-0 ml-auto pr-4"
              : "flex-wrap px-4 pt-3",
          className
        )}
        {...props}
      />
    );
  }
);

CardFooter.displayName = "CardFooter";

// ── CardMedia ────────────────────────────────────────────
// FF addition: a leading icon or brand logo(s). Not part of shadcn's anatomy,
// but the connective tissue most product cards need. A tuple renders a
// connected logo pair (e.g. a trigger — target).

type CardLogo = string | [string, string];

interface CardMediaProps {
  logo?: CardLogo;
  logoAlt?: string;
  icon?: IconComponent;
  size?: number;
  className?: string;
}

function CardMedia({ logo, logoAlt, icon: Icon, size = 22, className }: CardMediaProps) {
  const { orientation } = useContext(CardContext);
  // Stacked: sits in the header grid; add an extra 8px so the gap below the
  // icon reads 12px (header gap-1 + mb-2). Inline: leading slot — the card owns
  // the left inset, so no extra padding here.
  const wrap = cn(orientation === "inline" ? "" : "mb-2", className);

  if (logo) {
    const logos = Array.isArray(logo) ? logo : [logo];
    return (
      <span
        data-slot="card-media"
        className={cn("inline-flex items-center gap-1.5 shrink-0", wrap)}
      >
        {logos.map((src, i) => (
          <span key={i} className="inline-flex items-center gap-1.5">
            {i > 0 && <span aria-hidden className="w-2 h-px bg-border" />}
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={src}
              alt={logoAlt ?? ""}
              width={size}
              height={size}
              className={cn("object-contain", "rounded-lg")}
              style={{ width: size, height: size }}
            />
          </span>
        ))}
      </span>
    );
  }
  if (Icon) {
    // The icon sits in a 32×32 tinted tile so it reads as a media slot rather
    // than a bare glyph. The tile is an overlay tint (not a solid surface) so it
    // blends over whatever is behind it — the substrate or the hover highlight.
    return (
      <span
        data-slot="card-media"
        className={cn(
          "inline-flex items-center justify-center shrink-0 size-8 bg-hover",
          "rounded-lg",
          wrap
        )}
      >
        <Icon size={18} strokeWidth={1.5} className="text-fg-muted" />
      </span>
    );
  }
  return null;
}

// ── CardImage ────────────────────────────────────────────
// FF addition: the prominent, full-bleed image (distinct from a small logo).
// Stacked → a top banner; inline → a full-height leading image on the left that
// bleeds past the card's left inset to sit flush against the edge.

interface CardImageProps {
  src: string;
  alt?: string;
  className?: string;
}

function CardImage({ src, alt, className }: CardImageProps) {
  const { orientation } = useContext(CardContext);
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src={src}
      alt={alt ?? ""}
      data-slot="card-image"
      // Media follows the active container shape so standalone, grouped, and
      // portalled cards remain visually aligned when the shape theme changes.
      className={cn(
        "object-cover",
        "rounded-xl",
        orientation === "inline"
          ? "size-40 shrink-0"
          : "w-full aspect-[16/9]",
        className
      )}
    />
  );
}

// A stable marker so the Card can recognise an image child by name, surviving
// module-identity mismatches (e.g. HMR duplication) that break `type ===`.
CardImage.displayName = "CardImage";

// ── CardEyebrow ──────────────────────────────────────────
// Small uppercase label above the title (e.g. "New Model").

const CardEyebrow = forwardRef<HTMLSpanElement, HTMLAttributes<HTMLSpanElement>>(
  ({ className, ...props }, ref) => (
    <span
      ref={ref}
      data-slot="card-eyebrow"
      className={cn(
        "text-label uppercase text-fg-muted",
        "font-semibold",
        className
      )}
      {...props}
    />
  )
);

CardEyebrow.displayName = "CardEyebrow";

// ── CardFeature ──────────────────────────────────────────
// FF addition: an icon + title + description row, for feature lists inside
// CardContent.

interface CardFeatureProps {
  icon?: IconComponent;
  title: string;
  description?: string;
}

function CardFeature({ icon: Icon, title, description }: CardFeatureProps) {
  return (
    <div data-slot="card-feature" className="flex items-start gap-2.5">
      {Icon && (
        <Icon
          size={16}
          strokeWidth={1.5}
          className="mt-0.5 shrink-0 text-fg-muted"
        />
      )}
      <div className="flex flex-col gap-0.5 min-w-0">
        <span
          className="text-body text-fg-default font-medium"
        >
          {title}
        </span>
        {description && (
          <span className="text-label text-fg-muted">
            {description}
          </span>
        )}
      </div>
    </div>
  );
}

// ── CardButton ───────────────────────────────────────────
// Self-contained action button for the footer (keeps Card free of a Button
// dependency, so it installs standalone). Renders an anchor when `href` is set.

type CardButtonVariant = "primary" | "secondary" | "ghost" | "link";

const CARD_BUTTON_VARIANTS: Record<CardButtonVariant, string> = {
  primary: "bg-brand text-fg-on-brand hover:bg-brand-hover active:bg-brand-active",
  secondary: "bg-secondary-action text-fg-default hover:bg-secondary-action-hover active:bg-secondary-action-active",
  ghost: "text-fg-muted hover:text-fg-default hover:bg-hover active:bg-active",
  link: "text-fg-default underline-offset-4 hover:underline !px-0 !h-auto",
};

interface CardButtonProps {
  children: React.ReactNode;
  onClick?: () => void;
  href?: string;
  variant?: CardButtonVariant;
  icon?: IconComponent;
  iconPosition?: "start" | "end";
  /** Opens the href in a new tab and appends an outward arrow glyph. */
  external?: boolean;
  disabled?: boolean;
}

function CardButton({
  children,
  onClick,
  href,
  variant = "ghost",
  icon: Icon,
  iconPosition,
  external = false,
  disabled = false,
}: CardButtonProps) {
  const ArrowRight = useIcon("arrow-right");
  const position = iconPosition ?? (external ? "end" : "start");

  const glyph = Icon ? (
    <Icon
      size={14}
      strokeWidth={1.5}
      className="shrink-0 transition-[stroke-width] duration-fast group-hover/action:stroke-[2]"
    />
  ) : null;
  const externalGlyph = external ? (
    <ArrowRight
      size={13}
      strokeWidth={1.5}
      className="shrink-0 -rotate-45 transition-[stroke-width] duration-fast group-hover/action:stroke-[2]"
    />
  ) : null;

  const inner = (
    <>
      {position === "start" && glyph}
      <span>{children}</span>
      {position === "end" && glyph}
      {externalGlyph}
    </>
  );

  const classes = cn(
    "group/action relative z-action inline-flex items-center justify-center gap-1.5 h-control-sm px-2.5 text-label cursor-pointer outline-none",
    "transition-colors duration-fast",
    "focus-visible:ring-1 focus-visible:ring-focus-ring",
    "disabled:opacity-50 disabled:pointer-events-none",
    "rounded-lg",
    CARD_BUTTON_VARIANTS[variant]
  );

  if (href) {
    return (
      <a
        href={href}
        onClick={(event) => {
          if (disabled) {
            event.preventDefault();
            return;
          }
          onClick?.();
        }}
        target={external ? "_blank" : undefined}
        rel={external ? "noopener noreferrer" : undefined}
        aria-disabled={disabled || undefined}
        tabIndex={disabled ? -1 : undefined}
        className={cn(classes, "font-medium")}
      >
        {inner}
      </a>
    );
  }

  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      className={cn(classes, "font-medium")}
    >
      {inner}
    </button>
  );
}

export {
  Card,
  CardGroup,
  CardHeader,
  CardTitle,
  CardDescription,
  CardAction,
  CardContent,
  CardFooter,
  CardMedia,
  CardImage,
  CardEyebrow,
  CardFeature,
  CardButton,
};
export type {
  CardProps,
  CardGroupProps,
  CardLogo,
  CardButtonProps,
  CardButtonVariant,
};
