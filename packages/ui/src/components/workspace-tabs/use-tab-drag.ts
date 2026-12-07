"use client";

import { useRef, type KeyboardEvent, type MouseEvent, type PointerEvent } from "react";

const tabSelector = "[data-workspace-tab-id]";

interface TabDrag {
  pointerId: number;
  trigger: HTMLElement;
  x: number;
  y: number;
  started: boolean;
  target: HTMLElement | null;
}

export function useWorkspaceTabDrag(onMove: (sourceId: string, targetId: string) => void) {
  const drag = useRef<TabDrag | null>(null);
  const suppressClick = useRef(false);

  function reset(current: TabDrag) {
    drag.current = null;
    delete current.trigger.dataset.dragging;
    if (current.target) delete current.target.dataset.dropTarget;
    if (current.trigger.hasPointerCapture?.(current.pointerId)) {
      current.trigger.releasePointerCapture(current.pointerId);
    }
  }

  return {
    onPointerDownCapture(event: PointerEvent<HTMLDivElement>) {
      if (!event.isPrimary || event.button !== 0) return;
      suppressClick.current = false;
      const trigger = (event.target as Element).closest<HTMLElement>(tabSelector);
      if (!trigger || !trigger.setPointerCapture) return;
      if (drag.current) reset(drag.current);
      // Selection happens on click, so dragging a background tab preserves selection.
      if (event.pointerType === "mouse") event.preventDefault();
      trigger.setPointerCapture(event.pointerId);
      drag.current = { pointerId: event.pointerId, trigger, x: event.clientX, y: event.clientY, started: false, target: null };
    },
    onPointerMove(event: PointerEvent<HTMLDivElement>) {
      const current = drag.current;
      if (!current || current.pointerId !== event.pointerId) return;
      if (!current.started) {
        const horizontal = Math.abs(event.clientX - current.x);
        const vertical = Math.abs(event.clientY - current.y);
        if (vertical >= 6 && vertical > horizontal) {
          suppressClick.current = true;
          reset(current);
          return;
        }
        if (horizontal < 6) return;
        current.started = true;
        current.trigger.dataset.dragging = "";
        suppressClick.current = true;
      }
      const target = current.trigger.ownerDocument.elementFromPoint(event.clientX, event.clientY)
        ?.closest<HTMLElement>('[data-slot="closable-tab"]')?.querySelector<HTMLElement>(tabSelector);
      const next = target && target !== current.trigger && event.currentTarget.contains(target)
        && target.dataset.pinned === current.trigger.dataset.pinned ? target : null;
      if (current.target === next) return;
      if (current.target) delete current.target.dataset.dropTarget;
      current.target = next;
      if (next) next.dataset.dropTarget = "";
    },
    onPointerUp(event: PointerEvent<HTMLDivElement>) {
      const current = drag.current;
      if (!current || current.pointerId !== event.pointerId) return;
      const source = current.trigger.dataset.workspaceTabId;
      const target = current.target?.dataset.workspaceTabId;
      reset(current);
      if (!current.started && event.pointerType === "mouse") current.trigger.focus({ preventScroll: true });
      if (source && target) onMove(source, target);
    },
    onLostPointerCapture(event: PointerEvent<HTMLDivElement>) {
      if (drag.current?.pointerId === event.pointerId) reset(drag.current);
    },
    onPointerCancel(event: PointerEvent<HTMLDivElement>) {
      if (drag.current?.pointerId === event.pointerId) reset(drag.current);
    },
    onContextMenuCapture() {
      // Ctrl-click can open a context menu after starting a primary-pointer gesture.
      if (drag.current) reset(drag.current);
    },
    onKeyDownCapture(event: KeyboardEvent<HTMLDivElement>) {
      if (event.key !== "Escape" || !drag.current?.started) return;
      event.preventDefault();
      reset(drag.current);
    },
    onClickCapture(event: MouseEvent<HTMLDivElement>) {
      if (!suppressClick.current || event.detail === 0) return;
      suppressClick.current = false;
      event.preventDefault();
      event.stopPropagation();
    },
  };
}
