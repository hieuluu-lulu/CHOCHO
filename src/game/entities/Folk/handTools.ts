import { ConeGeometry, IcosahedronGeometry, TorusGeometry } from 'three';
import { PALETTE } from '../../../data/palette';
import type { ColoredPart } from '../../../utils/mergeColoredParts';
import { tube } from '../../world/kit/shapes';

/** Liềm: a short handle and a crescent of steel. The hand is at the origin, its front to -Z. */
export function createSickle(): ColoredPart[] {
  return [
    { geometry: tube([0, 0, 0.06], [0, 0, -0.12], 0.018, 5), color: PALETTE.woodDark },
    {
      geometry: new TorusGeometry(0.11, 0.012, 4, 8, Math.PI * 0.85)
        .rotateX(Math.PI / 2)
        .scale(1, 1.4, 1),
      color: PALETTE.steel,
      x: -0.09,
      z: -0.13,
    },
  ];
}

/** A bunch of seedlings, with the mud still on their roots. */
export function createSeedlings(): ColoredPart[] {
  return [
    ...[-0.4, -0.15, 0.12, 0.38].map((lean, index) => ({
      geometry: new ConeGeometry(0.03, 0.3, 4).rotateZ(lean).rotateX(-1.5),
      color: index % 2 ? PALETTE.riceYoung : '#7DB84A',
      x: lean * 0.16,
      z: -0.16,
    })),
    {
      geometry: new IcosahedronGeometry(1, 1).scale(0.05, 0.05, 0.06),
      color: PALETTE.bund,
      z: -0.02,
    },
  ];
}
