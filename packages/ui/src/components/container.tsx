"use client";

import {
  forwardRef,
  type ComponentPropsWithoutRef,
  type CSSProperties,
} from "react";
import { SurfaceProvider, useSurface } from "#system/surface-context";
import { cn } from "#system/utils";

/**
 * A composable, raised container for one cohesive area of work. It is a
 * surface component — like Card — rather than a page-layout primitive. Its
 * optional header and footer stay on the raised frame. The inset body shares
 * the frame's menu level, including when the frame sits inside a dialog.
 */
export type ContainerProps = ComponentPropsWithoutRef<"div">;
export type ContainerHeaderProps = ComponentPropsWithoutRef<"header">;
export interface ContainerBodyProps extends ComponentPropsWithoutRef<"div"> {
  /**
   * Caps a content-driven body and lets its overflowing content scroll
   * vertically. Leave unset when the body should grow with its content.
   */
  maxHeight?: CSSProperties["maxHeight"];
}
export type ContainerFooterProps = ComponentPropsWithoutRef<"footer">;

const Container = forwardRef<HTMLDivElement, ContainerProps>(
  ({ className, ...props }, ref) => {
    const parent = useSurface();
    return (
      <SurfaceProvider role={parent === "base" ? "raised" : parent}>
        <div
          ref={ref}
          data-slot="container"
          className={cn(
            "concentric-2xl flex min-h-0 min-w-0 flex-col gap-1 rounded-2xl bg-surface-raised p-1",
            className
          )}
          {...props}
        />
      </SurfaceProvider>
    );
  }
);

Container.displayName = "Container";

const ContainerHeader = forwardRef<HTMLElement, ContainerHeaderProps>(
  ({ className, ...props }, ref) => (
    <header
      ref={ref}
      data-slot="container-header"
      className={cn(
        "flex shrink-0 min-w-0 flex-wrap items-center justify-between gap-2 px-3",
        className
      )}
      {...props}
    />
  )
);

ContainerHeader.displayName = "ContainerHeader";

const ContainerBody = forwardRef<HTMLDivElement, ContainerBodyProps>(
  ({ className, maxHeight, style, ...props }, ref) => (
    <div
      ref={ref}
      data-slot="container-body"
      className={cn(
        "min-h-0 min-w-0 flex-1 overflow-auto overscroll-auto rounded-concentric border-hairline border-border bg-surface-floating p-4",
        className
      )}
      style={maxHeight === undefined ? style : { ...style, maxHeight }}
      {...props}
    />
  )
);

ContainerBody.displayName = "ContainerBody";

const ContainerFooter = forwardRef<HTMLElement, ContainerFooterProps>(
  ({ className, ...props }, ref) => (
    <footer
      ref={ref}
      data-slot="container-footer"
      className={cn(
        "flex shrink-0 min-w-0 flex-wrap items-center justify-end gap-2 px-3 py-2",
        className
      )}
      {...props}
    />
  )
);

ContainerFooter.displayName = "ContainerFooter";

export {
  Container,
  ContainerHeader,
  ContainerBody,
  ContainerFooter,
};
