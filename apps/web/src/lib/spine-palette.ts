/**
 * Approved Blue Shelf spine palette in exact order.
 * Every foreground/background pair passes WCAG AA (5.13:1 – 15.97:1).
 */
export const SPINE_PALETTE = [
  { bg: "#2451E6", fg: "#FFFFFF", tint: "#2451E61F", iconFg: "#2451E6", isInk: false },
  { bg: "#FFAE33", fg: "#17213A", tint: "#FFAE332B", iconFg: "#8A5A00", isInk: false },
  { bg: "#0B7A5B", fg: "#FFFFFF", tint: "#0B7A5B1F", iconFg: "#0B7A5B", isInk: false },
  { bg: "#C92F68", fg: "#FFFFFF", tint: "#C92F681F", iconFg: "#C92F68", isInk: false },
  { bg: "#17213A", fg: "#FFFFFF", tint: "#17213A1F", iconFg: "#17213A", isInk: true },
  { bg: "#9BC4FF", fg: "#17213A", tint: "#9BC4FF40", iconFg: "#1B42C4", isInk: false },
  { bg: "#FFD98A", fg: "#17213A", tint: "#FFD98A4D", iconFg: "#8A5A00", isInk: false },
  { bg: "#9FE3CB", fg: "#17213A", tint: "#9FE3CB4D", iconFg: "#0B7A5B", isInk: false },
] as const;

export function getSpinePalette(index: number) {
  return SPINE_PALETTE[((index % SPINE_PALETTE.length) + SPINE_PALETTE.length) % SPINE_PALETTE.length]!;
}
