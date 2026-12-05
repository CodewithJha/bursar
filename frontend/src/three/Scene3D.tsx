import { Component, lazy, Suspense, useRef, useState, type ReactNode } from 'react';
import { frame } from './camera';
import { CssScene } from './CssScene';
import { useAfterPaint, useReducedMotion, useTokens, useWidth } from './hooks';
import type { Part } from './parts';
import './scene.css';
import { supportsWebGL } from './webgl';

// The WebGL renderer (three.js) is its own chunk, fetched only after first paint.
const GlScene = lazy(() => import('./GlScene'));

type Props = {
  parts: Part[];
  /** Pixel size; with `fluid` the width follows the container and only the height is fixed. */
  size: { width: number; height: number };
  fluid?: boolean;
  /** Text equivalent shown beside the picture; the picture itself is hidden from assistive tech. */
  caption: string;
  tilt?: boolean;
  onSelect?: (id: string) => void;
};

/** Reports a WebGL failure (for example a blocked context in the sandbox) so the CSS version takes over. */
class GlBoundary extends Component<{ onError: () => void; children: ReactNode }> {
  override state = {};
  static getDerivedStateFromError(): object {
    return {};
  }
  override componentDidCatch(): void {
    this.props.onError();
  }
  override render(): ReactNode {
    return this.props.children;
  }
}

export function Scene3D({
  parts,
  size,
  fluid = false,
  caption,
  tilt = false,
  onSelect,
}: Props): React.JSX.Element {
  const stage = useRef<HTMLDivElement>(null);
  const width = useWidth(stage, size.width);
  const reduced = useReducedMotion();
  const ready = useAfterPaint();
  const colors = useTokens();
  const [hovered, setHovered] = useState<string | null>(null);
  const [glFailed, setGlFailed] = useState(false);
  const useGl = supportsWebGL() && !glFailed;
  const view = frame(parts, { width, height: size.height });
  const shared = { parts, hovered, animate: !reduced, tilt, colors, onHover: setHovered, onSelect };
  const label = parts.find((part) => part.id !== undefined && part.id === hovered)?.label;

  return (
    <figure className="scene">
      <div
        ref={stage}
        className="scene-stage"
        aria-hidden="true"
        data-renderer={useGl ? 'webgl' : 'css'}
        data-selectable={onSelect ? 'true' : 'false'}
        data-hovering={hovered === null ? 'false' : 'true'}
        style={{ height: size.height, ...(fluid ? {} : { maxWidth: size.width }) }}
      >
        {useGl ? (
          ready && (
            <GlBoundary
              onError={() => {
                setGlFailed(true);
              }}
            >
              <Suspense fallback={null}>
                <GlScene {...shared} frame={view} />
              </Suspense>
            </GlBoundary>
          )
        ) : (
          <CssScene {...shared} frame={view} width={width} height={size.height} />
        )}
        {label && <span className="scene-label">{label}</span>}
      </div>
      <figcaption className="scene-caption helper">{caption}</figcaption>
    </figure>
  );
}
