export type Vec3 = readonly [number, number, number];

/** Design tokens the scenes read (docs/DESIGN.md section 2); the renderers resolve them from CSS variables. */
export const TOKENS = [
  'surface-page',
  'surface-raised',
  'surface-sunken',
  'ink-900',
  'ink-500',
  'clay-600',
  'on-clay',
  'moss-700',
  'ochre-400',
  'madder-700',
] as const;
export type Token = (typeof TOKENS)[number];

export type MarkShape = 'circle' | 'diamond' | 'triangle' | 'square' | 'ring';

/**
 * One procedural solid, in world units (x right, y up, z toward the viewer).
 * 'box' and 'disc' are centred on `pos`; 'mark' is a flat shape lying at `pos.y`, sized by `size[0]` and `size[2]`.
 * Parts sharing an `id` hover, lift and select together.
 */
export type Part = {
  key: string;
  kind: 'box' | 'disc' | 'mark';
  shape?: MarkShape;
  pos: Vec3;
  size: Vec3;
  color: Token;
  opacity?: number;
  /** Starting position of a one-time settle animation. */
  from?: Vec3;
  id?: string;
  label?: string;
  lifts?: boolean;
};
