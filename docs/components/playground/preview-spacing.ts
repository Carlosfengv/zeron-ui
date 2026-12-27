import { scaledSpacing, spacingLabel, spacingUnit } from "./spacing-scale";

// A component owns its entire subtree unless it exposes a layout slot.
// In particular, an ARIA grid is a widget, unlike a CSS grid used for layout.
const layoutSlots = new Set([
  "component-preview-content", "app-shell", "app-shell-header", "app-shell-main", "app-shell-sidebar",
  "auth-layout", "auth-layout-body", "auth-layout-content", "auth-layout-header", "auth-layout-footer",
  "page-layout", "page-header", "page-header-content", "page-actions", "page-content", "page-content-header",
  "page-body", "page-columns", "page-primary", "page-sidebar", "page-aside", "page-subnav",
  "sidebar", "sidebar-panel-wrapper", "sidebar-panel", "sidebar-header", "sidebar-footer", "sidebar-content",
  "sidebar-content-inner", "sidebar-group", "sidebar-group-label", "sidebar-group-content",
  "card", "card-group", "card-header", "card-content", "card-footer", "container", "container-header",
  "container-body", "container-footer", "scroll-area", "scroll-area-viewport", "field-group",
  "top-nav", "top-nav-actions", "resource-detail-summary", "resource-detail-navigation",
  // Block-level sections that compose other layout and UI components.
  "account-activity", "agent-orchestration", "agent-run-detail", "agent-runs", "agent-runs-sessions",
  "deployment-detail", "fallback-chain", "file-manager", "infinite-log-detail-panel", "integration-cables",
  "model-router", "operations-workspace-shell", "project-monitor", "sales-conversion-funnel",
  "storage-usage-content", "usage-budget-forecast", "usage-forecast-detail", "usage-timeline", "website-analytics",
]);
const containers = "main,article,section,header,footer,aside,nav,form,fieldset,div,ul,ol,li,dl,figure";
const layoutRoles = new Set(["main", "navigation", "region", "group", "list", "listitem", "form",
  "article", "banner", "contentinfo", "complementary", "presentation", "none", "tabpanel"]);

function boundary(node: Element) {
  if (!(node instanceof HTMLElement) || node.matches("button,a,label,table,input,select,textarea,pre,code,[hidden],[contenteditable]:not([contenteditable=false]),.sr-only")) return true;
  const role = node.getAttribute("role");
  const slot = node.dataset.slot;
  return (!!role && !layoutRoles.has(role)) || (!!slot && !layoutSlots.has(slot));
}

function insideLayout(node: Element, root: HTMLElement) {
  for (let parent: Element | null = node; parent && parent !== root; parent = parent.parentElement) {
    if (boundary(parent)) return false;
  }
  return true;
}

const properties = ["padding-top", "padding-right", "padding-bottom", "padding-left", "row-gap", "column-gap"] as const;
type Property = typeof properties[number];
type SpacingTarget = { unit: number; sizes: Partial<Record<Property, number>> };
type SpacingTargets = Map<HTMLElement, SpacingTarget>;

function pixels(value: string) {
  return value.endsWith("px") ? parseFloat(value) : 0;
}

// Restoring the original CSS can start a transition *from* our scaled value.
// getComputedStyle then reports the in-flight value. Read the destination for
// baselines only, leaving animation playback and the live guides untouched.
function spacingDestinations(root: HTMLElement) {
  const destinations = new Map<Element, Partial<Record<Property, number>>>();
  for (const animation of root.getAnimations?.({ subtree: true }) ?? []) {
    if (!("transitionProperty" in animation)) continue;
    const property = animation.transitionProperty as Property;
    if (!properties.includes(property)) continue;
    const effect = animation.effect as KeyframeEffect | null;
    if (!effect?.target || effect.pseudoElement) continue;
    const key = property.replace(/-([a-z])/g, (_, letter: string) => letter.toUpperCase());
    const end = effect.getKeyframes().at(-1)?.[key];
    if (typeof end !== "string") continue;
    const values = destinations.get(effect.target) ?? {};
    values[property] = pixels(end);
    destinations.set(effect.target, values);
  }
  return destinations;
}

export function spacingTargets(root: HTMLElement, includeRoot = false): SpacingTargets {
  const targets: SpacingTargets = new Map();
  if (boundary(root)) return targets;
  const destinations = spacingDestinations(root);
  const rem = pixels(getComputedStyle(root.ownerDocument.documentElement).fontSize);
  const walker = root.ownerDocument.createTreeWalker(root, NodeFilter.SHOW_ELEMENT, {
    acceptNode(node) {
      return boundary(node as Element) ? NodeFilter.FILTER_REJECT : NodeFilter.FILTER_ACCEPT;
    },
  });
  for (let current: Node | null = includeRoot ? root : walker.nextNode(); current; current = walker.nextNode()) {
    const node = current as HTMLElement;
    if (!node.childElementCount || !node.matches(containers)) continue;
    const style = getComputedStyle(node);
    if (["none", "contents", "inline", "inline-flex", "inline-grid"].includes(style.display) ||
        style.position === "absolute" || style.position === "fixed") continue;
    const hasGap = node.childElementCount > 1 && (style.display === "flex" || style.display === "grid");
    const sizes: Partial<Record<Property, number>> = {};
    const destination = destinations.get(node);
    for (const property of properties) {
      if (!hasGap && property.endsWith("gap")) continue;
      const size = destination?.[property] ?? pixels(style.getPropertyValue(property));
      if (size > 0) sizes[property] = size;
    }
    if (Object.keys(sizes).length) targets.set(node, { unit: spacingUnit(style, rem), sizes });
  }
  return targets;
}

// A var() shorthand has no CSSOM longhand values until computed. Keep the
// authored declaration intact as a unit instead of restoring empty longhands.
function override(node: HTMLElement, values: Record<string, string>) {
  const { style } = node;
  const original = node.getAttribute("style");
  for (const name of ["padding", "gap"]) {
    const keys = properties.filter((key) => key.includes(name));
    if (!keys.some((key) => key in values) || !style.getPropertyValue(name).includes("var(")) continue;
    values[name] = keys.map((key) => values[key] ?? "0px").join(" ");
    for (const key of keys) delete values[key];
  }
  const restore = Object.entries(values).map(([property, value]) => {
    const previous = style.getPropertyValue(property);
    const priority = style.getPropertyPriority(property);
    style.setProperty(property, value, "important");
    const applied = style.getPropertyValue(property);
    const appliedPriority = style.getPropertyPriority(property);
    return () => {
      if (style.getPropertyValue(property) === applied && style.getPropertyPriority(property) === appliedPriority) {
        style.setProperty(property, previous, priority);
      }
    };
  });
  const applied = node.getAttribute("style");
  return () => {
    // A demo may have changed unrelated inline styles in the meantime.
    if (node.getAttribute("style") !== applied) restore.forEach((undo) => undo());
    else if (original === null) node.removeAttribute("style");
    else node.setAttribute("style", original);
  };
}

function spacingOverrides(root: HTMLElement) {
  const applied = new Map<HTMLElement, () => void>();
  let undoScale: (() => void) | undefined;
  let percent = 100;
  let snap = true;

  function remove(node: HTMLElement) {
    applied.get(node)?.();
    applied.delete(node);
  }
  function clear() {
    applied.forEach((undo) => undo());
    applied.clear();
    undoScale?.();
    undoScale = undefined;
  }
  function sync(targets: SpacingTargets, next: number, shouldSnap: boolean) {
    if (next !== percent || snap !== shouldSnap || !targets.size) clear();
    percent = next;
    snap = shouldSnap;
    if (percent === 100 || !targets.size) return;
    // Never change --spacing itself. Icons, widths and heights share it.
    undoScale ??= override(root, { "--preview-spacing-scale": String(percent / 100) });
    for (const [node, { sizes, unit }] of targets) {
      if (applied.has(node)) continue;
      const values: Record<string, string> = {};
      for (const [property, size] of Object.entries(sizes)) {
        values[property] = scaledSpacing(size, unit, percent, snap);
      }
      applied.set(node, override(node, values));
    }
  }
  return { sync, remove, clear };
}

export function applySpacingScale(root: HTMLElement, targets: SpacingTargets, percent: number, snap: boolean) {
  const overrides = spacingOverrides(root);
  overrides.sync(targets, percent, snap);
  return overrides.clear;
}

type Bounds = Pick<DOMRect, "left" | "right" | "top" | "bottom">;
export interface SpacingBand {
  left: number;
  top: number;
  width: number;
  height: number;
  size: number;
  vertical: boolean;
  kind: "padding" | "gap";
  label: boolean;
  text: string;
  utility: string;
}

function intersect(a: Bounds, b: Bounds): Bounds {
  return {
    left: Math.max(a.left, b.left), top: Math.max(a.top, b.top),
    right: Math.min(a.right, b.right), bottom: Math.min(a.bottom, b.bottom),
  };
}

export function measureSpacing(root: HTMLElement, targets: SpacingTargets, local = false) {
  const frame = root.getBoundingClientRect();
  const rem = pixels(getComputedStyle(root.ownerDocument.documentElement).fontSize);
  const clips = new Map<Element, Bounds>([[root, frame]]);
  // The page body, sidebar and preview frame can all scroll independently.
  function clipFor(parent: Element | null): Bounds {
    if (!parent) return frame;
    const cached = clips.get(parent);
    if (cached) return cached;
    const clip = clipFor(parent.parentElement);
    const style = getComputedStyle(parent);
    const result = style.overflowX === "visible" && style.overflowY === "visible"
      ? clip : intersect(clip, parent.getBoundingClientRect());
    clips.set(parent, result);
    return result;
  }

  const bands: SpacingBand[] = [];
  for (const [node, { sizes }] of targets) {
    const rect = node.getBoundingClientRect();
    const clip = intersect(clipFor(node.parentElement), rect);
    if (clip.right <= clip.left || clip.bottom <= clip.top) continue;
    const style = getComputedStyle(node);
    if (style.visibility !== "visible") continue;
    const unit = spacingUnit(style, rem);
    // In a scrolling box the end padding lives after the last child, not
    // against the visible edge of the viewport.
    const scrollX = style.overflowX !== "visible" && node.scrollWidth > node.clientWidth;
    const scrollY = style.overflowY !== "visible" && node.scrollHeight > node.clientHeight;
    const left = rect.left + pixels(style.borderLeftWidth) - (scrollX ? node.scrollLeft : 0);
    const top = rect.top + pixels(style.borderTopWidth) - (scrollY ? node.scrollTop : 0);
    const right = scrollX ? left + node.scrollWidth : rect.right - pixels(style.borderRightWidth);
    const bottom = scrollY ? top + node.scrollHeight : rect.bottom - pixels(style.borderBottomWidth);
    const pt = pixels(style.paddingTop), pb = pixels(style.paddingBottom);
    const pl = pixels(style.paddingLeft), pr = pixels(style.paddingRight);

    function band(box: Bounds, vertical: boolean, size: number, prefix: string) {
      const visible = intersect(box, clip);
      const width = visible.right - visible.left, height = visible.bottom - visible.top;
      // Never label a partially clipped thickness as a smaller spacing value.
      if (size < 1 || (vertical ? width : height) < size - 0.5 || (vertical ? height : width) < 24) return;
      bands.push({
        left: visible.left - frame.left, top: visible.top - frame.top, width, height, vertical, size,
        kind: prefix.startsWith("gap") ? "gap" : "padding", label: false, ...spacingLabel(prefix, size, unit),
      });
    }

    const all = pt === pr && pr === pb && pb === pl;
    const py = all ? "p" : pt === pb ? "py" : null;
    const px = all ? "p" : pl === pr ? "px" : null;
    band({ left, top, right, bottom: top + pt }, false, pt, py ?? "pt");
    band({ left, top: bottom - pb, right, bottom }, false, pb, py ?? "pb");
    band({ left, top: top + pt, right: left + pl, bottom: bottom - pb }, true, pl, px ?? "pl");
    band({ left: right - pr, top: top + pt, right, bottom: bottom - pb }, true, pr, px ?? "pr");

    if (!sizes["column-gap"] && !sizes["row-gap"]) continue;
    const x = pixels(style.columnGap), y = pixels(style.rowGap);
    const children = Array.from(node.children)
      .filter((child) => !["absolute", "fixed"].includes(getComputedStyle(child).position))
      .map((child) => child.getBoundingClientRect())
      .filter((r) => r.width && r.height && r.bottom > clip.top && r.top < clip.bottom && r.right > clip.left && r.left < clip.right);
    // Match actual neighboring edges, even with grid wrap or reversed flex.
    // Extra space distributed by justify-between or auto margins isn't a gap.
    for (const a of children) {
      for (const b of children) {
        if (x && Math.abs(b.left - a.right - x) < 0.75) {
          band({ left: a.right, right: b.left, top: Math.max(a.top, b.top), bottom: Math.min(a.bottom, b.bottom) }, true, x, x === y ? "gap" : "gap-x");
        }
        if (y && Math.abs(b.top - a.bottom - y) < 0.75) {
          band({ left: Math.max(a.left, b.left), right: Math.min(a.right, b.right), top: a.bottom, bottom: b.top }, false, y, x === y ? "gap" : "gap-y");
        }
      }
    }
  }

  // Prioritize gaps between cards over the repeated padding inside each one.
  // A selected region can show its smaller gutters without crowding the page.
  const span = (b: SpacingBand) => b.vertical ? b.height : b.width;
  const score = (b: SpacingBand) => Math.min(span(b), 360) * Math.min(b.size, 20);
  bands.sort((a, b) => score(b) - score(a));
  const gaps = bands.filter((b) => b.kind === "gap" && (local || (b.size >= 4 && span(b) >= 48)));
  const visible = gaps.slice(0, 12);
  for (const pad of bands) {
    if (visible.length >= 12) break;
    if (pad.kind !== "padding" || (!local && pad.size < 6)) continue;
    // Adjacent padding and gap bands can easily look like a single gutter.
    if (visible.some((b) => b.vertical === pad.vertical &&
      b.left < pad.left + pad.width + 4 && pad.left < b.left + b.width + 4 &&
      b.top < pad.top + pad.height + 4 && pad.top < b.top + b.height + 4)) continue;
    visible.push(pad);
  }
  if (!visible.length) visible.push(...bands.slice(0, 6));
  const labels: Bounds[] = [];
  for (const b of visible) {
    const x = b.left + b.width / 2, y = b.top + b.height / 2;
    // Reserve room for both the measurement and its full utility on hover.
    const length = Math.max(b.text.length, b.utility.length) * 7 + 10;
    const dx = b.vertical ? 8 : length / 2, dy = b.vertical ? length / 2 : 8;
    if (x < dx || y < dy || x > frame.width - dx || y > frame.height - dy || span(b) < length) continue;
    if (labels.length >= 10 || labels.some((p) => p.right + 4 > x - dx && p.left - 4 < x + dx &&
      p.bottom + 4 > y - dy && p.top - 4 < y + dy)) continue;
    b.label = true;
    labels.push({ left: x - dx, right: x + dx, top: y - dy, bottom: y + dy });
  }
  return visible;
}

/** Keep original measurements until a layout subtree or the viewport changes. */
export function observeSpacing(
  root: HTMLElement,
  scope: HTMLElement | null,
  onMeasure: ((bands: SpacingBand[]) => void) | null,
  onScopeRemoved: () => void,
  onAvailability?: (available: boolean) => void,
) {
  const host = scope ?? root;
  const targets: SpacingTargets = new Map();
  const overrides = spacingOverrides(host);
  const dirty = new Set([host]);
  let percent = 100;
  let snap = true;
  let width = root.clientWidth;
  let frame = 0;

  function rescan() {
    const regions = [...dirty].filter((node) => {
      if (!host.contains(node)) return false;
      for (let p = node.parentElement; p && host.contains(p); p = p.parentElement) {
        if (dirty.has(p)) return false;
      }
      return true;
    });
    dirty.clear();
    // Restore before reading, but never touch unaffected siblings.
    for (const node of targets.keys()) {
      if (host.contains(node) && !regions.some((region) => region.contains(node))) continue;
      overrides.remove(node);
      targets.delete(node);
      if (onMeasure && node !== root) resize.unobserve(node);
    }
    for (const region of regions) {
      if (!insideLayout(region, root)) continue;
      for (const [node, target] of spacingTargets(region, region !== root)) {
        targets.set(node, target);
        if (onMeasure) resize.observe(node);
      }
    }
    onAvailability?.(targets.size > 0);
  }

  function update(next: number, shouldSnap: boolean) {
    if (scope && !root.contains(scope)) {
      overrides.clear();
      onScopeRemoved();
      return;
    }
    if (dirty.size || next !== percent || snap !== shouldSnap) {
      if (dirty.size) rescan();
      percent = next;
      snap = shouldSnap;
      overrides.sync(targets, percent, snap);
    }
    if (onMeasure) onMeasure(measureSpacing(root, targets, !!scope));
  }

  function schedule() {
    if (frame) return;
    frame = requestAnimationFrame(() => {
      frame = 0;
      update(percent, snap);
    });
  }
  function refresh() {
    width = root.clientWidth;
    dirty.add(host);
    schedule();
  }
  const resize = new ResizeObserver(() => {
    if (root.clientWidth !== width) refresh();
    else if (onMeasure) schedule();
  });
  resize.observe(root);
  const mutations = new MutationObserver((records) => {
    if (scope && !root.contains(scope)) return schedule();
    for (const { target, type, addedNodes, removedNodes, attributeName } of records) {
      if (!(target instanceof HTMLElement)) continue;
      if (scope && target.contains(scope) && target !== scope) {
        if (type === "attributes") dirty.add(scope);
        continue;
      }
      if (!host.contains(target)) continue;
      if (type === "childList" && ![...addedNodes, ...removedNodes].some((node) => node instanceof HTMLElement)) continue;
      // Ignore hover, chart and control mutations inside component boundaries.
      if (target !== host && target.parentElement && !insideLayout(target.parentElement, host)) continue;
      if (boundary(target) && !targets.has(target) && !["hidden", "role", "data-slot"].includes(attributeName ?? "")) continue;
      dirty.add(target);
    }
    if (dirty.size) schedule();
  });
  mutations.observe(root, {
    childList: true, subtree: true, attributes: true,
    attributeFilter: ["class", "hidden", "open", "data-state", "role", "data-slot"],
  });
  if (onMeasure) root.addEventListener("scroll", schedule, true);
  window.addEventListener("resize", refresh);
  return {
    setScale(next: number, shouldSnap: boolean) {
      if (dirty.size || next !== percent || snap !== shouldSnap) update(next, shouldSnap);
    },
    disconnect() {
      cancelAnimationFrame(frame);
      resize.disconnect();
      mutations.disconnect();
      root.removeEventListener("scroll", schedule, true);
      window.removeEventListener("resize", refresh);
      overrides.clear();
    },
  };
}
