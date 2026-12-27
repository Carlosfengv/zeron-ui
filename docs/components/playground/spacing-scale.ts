// Layout stops in Tailwind units, including the half steps used by small
// gutters. Halfway values round in the direction of the user's adjustment.
const layoutSteps = [
  0.25, 0.5, 1, 1.5, 2, 3, 4, 5, 6, 8, 10, 12, 14, 16,
  20, 24, 28, 32, 36, 40, 44, 48, 52, 56, 60, 64, 72, 80, 96,
];

export function snapSpacing(step: number, percent: number) {
  const target = step * percent / 100;
  // Include the original step so custom utilities never move in reverse.
  let nearest = step;
  for (const candidate of layoutSteps) {
    const distance = Math.abs(candidate - target);
    const best = Math.abs(nearest - target);
    if (distance < best || (distance === best && (percent < 100 ? candidate < nearest : candidate > nearest))) {
      nearest = candidate;
    }
  }
  return nearest;
}

/** Read the host theme. Tailwind's base unit can vary between previews. */
export function spacingUnit(style: CSSStyleDeclaration, rem: number) {
  const value = style.getPropertyValue("--spacing").trim();
  const multiplier = value.endsWith("rem") ? rem : value.endsWith("px") ? 1 : 0;
  const unit = parseFloat(value) * multiplier;
  return unit > 0 ? unit : 0;
}

export function scaledSpacing(size: number, unit: number, percent: number, snap: boolean) {
  // A non-Tailwind container can still participate in proportional scaling.
  if (!unit) return `calc(${size}px * var(--preview-spacing-scale))`;
  const step = size / unit;
  return snap
    ? `calc(var(--spacing) * ${snapSpacing(step, percent)})`
    : `calc(var(--spacing) * ${step} * var(--preview-spacing-scale))`;
}

export function spacingLabel(prefix: string, size: number, unit: number) {
  const pixels = `${Math.round(size * 100) / 100}px`;
  if (!unit) return { text: pixels, utility: `${prefix}-[${pixels}]` };
  const step = Math.round(size / unit * 1000) / 1000;
  return { text: `${step} · ${pixels}`, utility: `${prefix}-${step}` };
}
