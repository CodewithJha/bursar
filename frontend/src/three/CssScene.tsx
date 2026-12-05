import type { CSSProperties } from 'react';
import { MOTION, PERCENT, VIEW } from './layout';
import type { Frame } from './camera';
import type { Part, Vec3 } from './parts';
import type { SceneProps } from './sceneProps';
import './scene.css';

type Props = Omit<SceneProps, 'colors'> & { frame: Frame; width: number; height: number };

const px = (value: number): string => `${String(Math.round(value * PERCENT) / PERCENT)}px`;
const DISC_LAYER_PX = 1;
const DISC_LAYERS_MAX = 64;

/** One flat face of w by h pixels, centred on the part origin. */
function Face({
  w,
  h,
  className,
  transform,
}: {
  w: number;
  h: number;
  className: string;
  transform: string;
}): React.JSX.Element {
  const style: CSSProperties = {
    width: px(w),
    height: px(h),
    left: px(-w / 2),
    top: px(-h / 2),
    transform,
  };
  return <div className={`c3-face ${className}`} style={style} />;
}

function Solid({ part, zoom }: { part: Part; zoom: number }): React.JSX.Element {
  const [w, h, d] = part.size.map((v) => v * zoom) as [number, number, number];
  if (part.kind === 'mark') {
    return (
      <Face
        w={w}
        h={d}
        className={`c3-top c3-mark c3-${part.shape ?? 'circle'}`}
        transform="rotateX(90deg)"
      />
    );
  }
  if (part.kind === 'disc') {
    const layers = Math.min(DISC_LAYERS_MAX, Math.max(1, Math.round(h / DISC_LAYER_PX)));
    return (
      <>
        {Array.from({ length: layers }, (_, i) => (
          <Face
            key={i}
            w={w}
            h={d}
            className={i === 0 ? 'c3-top c3-round' : 'c3-front c3-round'}
            transform={`rotateX(90deg) translateZ(${px(h / 2 - (i * h) / layers)})`}
          />
        ))}
      </>
    );
  }
  return (
    <>
      <Face w={w} h={h} className="c3-front" transform={`translateZ(${px(d / 2)})`} />
      <Face
        w={d}
        h={h}
        className="c3-right"
        transform={`rotateY(90deg) translateZ(${px(w / 2)})`}
      />
      <Face w={w} h={d} className="c3-top" transform={`rotateX(90deg) translateZ(${px(h / 2)})`} />
    </>
  );
}

const place = (at: Vec3, zoom: number, lift = 0): string =>
  `translate3d(${px(at[0] * zoom)}, ${px(-(at[1] + lift) * zoom)}, ${px(at[2] * zoom)})`;

/** The same parts as WebGL, drawn as transformed divs; also the no-WebGL fallback. */
export function CssScene({
  parts,
  frame,
  width,
  height,
  hovered,
  animate,
  onHover,
  onSelect,
}: Props): React.JSX.Element {
  const { zoom, target } = frame;
  const world = `translate(${px(width / 2)}, ${px(height / 2)}) rotateX(${String(-VIEW.pitchDeg)}deg) rotateY(${String(-VIEW.yawDeg)}deg) ${place([-target[0], -target[1], -target[2]], zoom)}`;
  return (
    <div className="c3-world" style={{ transform: world }}>
      {parts.map((part) => {
        const lift = part.lifts && part.id === hovered ? MOTION.hoverLift : 0;
        const style = {
          transform: place(part.pos, zoom, lift),
          '--c': `var(--${part.color})`,
          '--settle': `${String(MOTION.settleMs)}ms`,
          ...(part.opacity === undefined ? {} : { '--o': part.opacity }),
          ...(animate && part.from
            ? { '--from': place(part.from, zoom), animationName: 'c3-settle' }
            : {}),
        } as CSSProperties;
        const id = part.id;
        return (
          <div
            key={part.key}
            className="c3-part"
            style={style}
            {...(id
              ? {
                  onPointerEnter: () => {
                    onHover(id);
                  },
                  onPointerLeave: () => {
                    onHover(null);
                  },
                  onClick: () => onSelect?.(id),
                }
              : {})}
          >
            <Solid part={part} zoom={zoom} />
          </div>
        );
      })}
    </div>
  );
}
