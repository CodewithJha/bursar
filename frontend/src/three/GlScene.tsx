import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { useEffect, useRef } from 'react';
import type { Group } from 'three';
import { CAMERA_DIR, type Frame } from './camera';
import { GEOMETRY, HALF, LIGHT, MOTION, RAD_PER_DEG, VIEW } from './layout';
import type { Part, Token } from './parts';
import type { SceneProps } from './sceneProps';

const QUARTER_TURN = Math.PI / 2;
const EASE_POWER = 3;
const ease = (k: number): number => 1 - (1 - k) ** EASE_POWER;

function Geometry({ part }: { part: Part }): React.JSX.Element {
  if (part.kind === 'box') return <boxGeometry />;
  if (part.kind === 'disc') return <cylinderGeometry args={[HALF, HALF, 1, GEOMETRY.segments]} />;
  switch (part.shape) {
    case 'diamond':
      return <circleGeometry args={[HALF, GEOMETRY.diamondSides, QUARTER_TURN]} />;
    case 'triangle':
      return <circleGeometry args={[HALF, GEOMETRY.triangleSides, QUARTER_TURN]} />;
    case 'square':
      return <planeGeometry />;
    case 'ring':
      return <ringGeometry args={[GEOMETRY.ringInner, HALF, GEOMETRY.segments]} />;
    default:
      return <circleGeometry args={[HALF, GEOMETRY.segments]} />;
  }
}

type MeshProps = Pick<SceneProps, 'onHover' | 'onSelect'> & {
  part: Part;
  lift: number;
  animate: boolean;
  colors: Record<Token, string>;
};

function PartMesh({
  part,
  lift,
  animate,
  colors,
  onHover,
  onSelect,
}: MeshProps): React.JSX.Element {
  const group = useRef<Group>(null);
  const born = useRef(performance.now());
  useFrame(({ invalidate }) => {
    const k =
      animate && part.from ? Math.min(1, (performance.now() - born.current) / MOTION.settleMs) : 1;
    const from = part.from ?? part.pos;
    const at = (axis: 0 | 1 | 2): number => from[axis] + (part.pos[axis] - from[axis]) * ease(k);
    group.current?.position.set(at(0), at(1) + lift, at(2));
    if (k < 1) invalidate();
  });
  const [w, h, d] = part.size;
  const flat = part.kind === 'mark';
  const events = part.id
    ? {
        onPointerOver: (event: { stopPropagation: () => void }) => {
          event.stopPropagation();
          onHover(part.id ?? null);
        },
        onPointerOut: () => {
          onHover(null);
        },
        onClick: () => {
          if (part.id) onSelect?.(part.id);
        },
      }
    : {};
  const color = colors[part.color];
  return (
    <group ref={group}>
      <mesh
        {...events}
        rotation={flat ? [-Math.PI / 2, 0, 0] : [0, 0, 0]}
        scale={flat ? [w, d, 1] : [w, h, d]}
      >
        <Geometry part={part} />
        {flat || part.opacity !== undefined ? (
          <meshBasicMaterial
            color={color}
            transparent
            opacity={part.opacity ?? 1}
            depthWrite={!part.opacity}
          />
        ) : (
          <meshLambertMaterial color={color} />
        )}
      </mesh>
    </group>
  );
}

/** Tips the scene toward the pointer, up to the design limit; renders only on pointer movement. */
function Tilt({
  enabled,
  children,
}: {
  enabled: boolean;
  children: React.ReactNode;
}): React.JSX.Element {
  const group = useRef<Group>(null);
  const { gl, invalidate } = useThree();
  useEffect(() => {
    const element = gl.domElement;
    const aim = (x: number, y: number): void => {
      group.current?.rotation.set(
        y * MOTION.tiltMaxDeg * RAD_PER_DEG,
        0,
        -x * MOTION.tiltMaxDeg * RAD_PER_DEG,
      );
      invalidate();
    };
    const move = (event: PointerEvent): void => {
      const box = element.getBoundingClientRect();
      aim(
        ((event.clientX - box.left) / box.width - HALF) * 2,
        ((event.clientY - box.top) / box.height - HALF) * 2,
      );
    };
    const leave = (): void => {
      aim(0, 0);
    };
    if (!enabled) return;
    element.addEventListener('pointermove', move);
    element.addEventListener('pointerleave', leave);
    return () => {
      element.removeEventListener('pointermove', move);
      element.removeEventListener('pointerleave', leave);
    };
  }, [enabled, gl, invalidate]);
  return <group ref={group}>{children}</group>;
}

export default function GlScene({
  parts,
  frame,
  hovered,
  animate,
  tilt,
  colors,
  onHover,
  onSelect,
}: SceneProps & { frame: Frame }): React.JSX.Element {
  const { zoom, target } = frame;
  const position = CAMERA_DIR.map((c, i) => (target[i] ?? 0) + c * VIEW.distance) as [
    number,
    number,
    number,
  ];
  return (
    <Canvas
      orthographic
      flat
      frameloop="demand"
      dpr={[1, VIEW.dprMax]}
      camera={{ position, zoom, near: VIEW.near, far: VIEW.far }}
      onCreated={({ camera }) => {
        camera.lookAt(...target);
      }}
    >
      <ambientLight intensity={LIGHT.ambient} />
      <directionalLight position={LIGHT.position} intensity={LIGHT.directional} />
      <Tilt enabled={tilt && animate}>
        {parts.map((part) => (
          <PartMesh
            key={part.key}
            part={part}
            lift={part.lifts && part.id === hovered ? MOTION.hoverLift : 0}
            animate={animate}
            colors={colors}
            onHover={onHover}
            onSelect={onSelect}
          />
        ))}
      </Tilt>
    </Canvas>
  );
}
