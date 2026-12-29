export const motionTokens = {
  duration: {
    micro: 0.12,
    small: 0.2,
    base: 0.28,
    sheet: 0.36,
  },
  ease: {
    out: [0.2, 0, 0, 1],
    in: [0.4, 0, 1, 1],
    standard: [0.2, 0, 0.2, 1],
  },
  spring: {
    // Damping sits above critical (2 * sqrt(stiffness) at mass 1), so there is no overshoot.
    indicator: { type: "spring", stiffness: 500, damping: 46, mass: 1 },
    sheet: { type: "spring", stiffness: 420, damping: 46, mass: 1 },
  },
} as const;
