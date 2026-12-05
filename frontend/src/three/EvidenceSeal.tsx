import { useMemo } from 'react';
import { copy } from '../copy/en';
import { SEAL } from './layout';
import { sealParts } from './models';
import { Scene3D } from './Scene3D';

/** Ring notches count the evidence gaps; stamped means published. The caption says the same in words. */
export function EvidenceSeal({
  gaps,
  published,
}: {
  gaps: number;
  published: boolean;
}): React.JSX.Element {
  const parts = useMemo(() => sealParts(gaps, published), [gaps, published]);
  return (
    <Scene3D
      parts={parts}
      size={{ width: SEAL.size, height: SEAL.size }}
      caption={copy.scenes.seal(gaps, published)}
    />
  );
}
