import type { Part, Token } from './parts';

/** What both renderers receive from Scene3D. */
export type SceneProps = {
  parts: Part[];
  hovered: string | null;
  /** False under prefers-reduced-motion: still frame, no settle, no tilt. */
  animate: boolean;
  tilt: boolean;
  colors: Record<Token, string>;
  onHover: (id: string | null) => void;
  onSelect?: ((id: string) => void) | undefined;
};
