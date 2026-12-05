/** Camera, motion and layout tunables for the three scenes (docs/DESIGN.md section 9). */
export const VIEW = {
  pitchDeg: 30,
  yawDeg: 35,
  dprMax: 2,
  fit: 0.9,
  maxZoom: 60,
  distance: 50,
  near: 0.1,
  far: 200,
} as const;

/** Intensities are in three.js physical units, so a white surface facing the light needs about pi in total. */
export const LIGHT = { ambient: 1.7, directional: 1.6, position: [3, 6, 2] } as const;

export const MOTION = { settleMs: 500, hoverLift: 0.2, tiltMaxDeg: 12 } as const;

export const FOLIO = {
  max: 7,
  width: 3,
  depth: 2,
  gap: 0.05,
  stagger: 0.5,
  thickness: [0.25, 0.4, 0.6],
  bandShare: 0.4,
  bandOverhang: 0.04,
  markInset: { x: 0.4, z: 0.35 },
  markSize: 0.3,
  tab: { size: [0.3, 0.12, 0.7], overhang: 0.1, sink: 0.06 },
  settleDrop: 1,
  groundMargin: 1,
  /** A report counts as due soon, and gets a tab, within this many days (or when late). */
  tabDays: 30,
  size: { width: 264, height: 176 },
} as const;

export const RAIL = {
  length: 10,
  depth: 1.2,
  thickness: 0.25,
  pegWidth: 0.28,
  pegMin: 0.15,
  pegMax: 1.4,
  height: 120,
  fallbackWidth: 640,
  markerWidth: 0.08,
  markerHeight: 0.7,
  markerOverhang: 0.3,
  groundMargin: 1,
} as const;

export const SEAL = {
  radius: 1,
  thickness: 0.3,
  lift: 0.5,
  maxNotches: 12,
  size: 160,
  sheetMargin: 0.8,
  sheetThickness: 0.03,
  ringScale: 1.3,
  notch: 0.18,
  notchOversize: 0.02,
} as const;

export const GROUND_OPACITY = 0.16;
/** Raised just above the surface it lies on, so flat marks never z-fight. */
export const MARK_EPSILON = 0.01;

export const HALF = 0.5;
export const RAD_PER_DEG = Math.PI / 180;
export const PERCENT = 100;
export const MIN_EXTENT = 1e-6;
/** Segment counts and radii of the procedural GL geometry. */
export const GEOMETRY = {
  segments: 40,
  diamondSides: 4,
  triangleSides: 3,
  ringInner: 0.38,
} as const;
