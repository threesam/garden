// Where things sit around the pyre divers campfire, from pyredivers.com. Units
// are fractions of the scene's size `u`, measured from the foot of the fire,
// y down. The page places the links and the heads from these numbers in CSS
// (so they are right before any script runs) and campfire.ts draws from the
// same ones.

/** The five stones, left to right: centre and radii. */
export const STONES = [
  { dx: -0.105, cy: 0.012, rx: 0.032, ry: 0.0195 },
  { dx: -0.045, cy: 0.02, rx: 0.046, ry: 0.025 },
  { dx: 0.008, cy: 0.028, rx: 0.04, ry: 0.027 },
  { dx: 0.062, cy: 0.018, rx: 0.037, ry: 0.021 },
  { dx: 0.118, cy: 0.01, rx: 0.03, ry: 0.0185 },
] as const;

/** Sam's log, then Steve's. `head` is the height of the photo on top. */
export const LOGS = [
  { dx: -0.31, cy: 0.05, rx: 0.075, ry: 0.017, tilt: -0.07, head: 0.058 },
  { dx: 0.3, cy: 0.046, rx: 0.075, ry: 0.017, tilt: 0.06, head: 0.064 },
] as const;

/** How far a sitter's neck is above the top of the log. */
export const NECK = 0.062;
