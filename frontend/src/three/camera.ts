import { HALF, MIN_EXTENT, RAD_PER_DEG, VIEW } from './layout';
import type { Part, Vec3 } from './parts';

const pitch = VIEW.pitchDeg * RAD_PER_DEG;
const yaw = VIEW.yawDeg * RAD_PER_DEG;

/** Unit vector from the target toward the camera. */
export const CAMERA_DIR: Vec3 = [
  Math.cos(pitch) * Math.sin(yaw),
  Math.sin(pitch),
  Math.cos(pitch) * Math.cos(yaw),
];
const RIGHT: Vec3 = [Math.cos(yaw), 0, -Math.sin(yaw)];
const UP: Vec3 = [
  -Math.sin(pitch) * Math.sin(yaw),
  Math.cos(pitch),
  -Math.sin(pitch) * Math.cos(yaw),
];

const dot = (a: Vec3, b: Vec3): number => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];

export type Frame = { zoom: number; target: Vec3 };

/** Zoom and look-at point that centre the parts' screen extent in `size` pixels. */
export function frame(parts: Part[], size: { width: number; height: number }): Frame {
  const xs: number[] = [];
  const ys: number[] = [];
  for (const { pos, size: box } of parts) {
    for (const sx of [-HALF, HALF]) {
      for (const sy of [-HALF, HALF]) {
        for (const sz of [-HALF, HALF]) {
          const corner: Vec3 = [pos[0] + sx * box[0], pos[1] + sy * box[1], pos[2] + sz * box[2]];
          xs.push(dot(corner, RIGHT));
          ys.push(dot(corner, UP));
        }
      }
    }
  }
  if (xs.length === 0) return { zoom: 1, target: [0, 0, 0] };
  const [x0, x1] = [Math.min(...xs), Math.max(...xs)];
  const [y0, y1] = [Math.min(...ys), Math.max(...ys)];
  const zoom = Math.min(
    VIEW.maxZoom,
    (VIEW.fit * size.width) / Math.max(x1 - x0, MIN_EXTENT),
    (VIEW.fit * size.height) / Math.max(y1 - y0, MIN_EXTENT),
  );
  const [cx, cy] = [(x0 + x1) / 2, (y0 + y1) / 2];
  return {
    zoom,
    target: [RIGHT[0] * cx + UP[0] * cy, RIGHT[1] * cx + UP[1] * cy, RIGHT[2] * cx + UP[2] * cy],
  };
}
