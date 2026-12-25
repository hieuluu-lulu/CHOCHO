import { TorusGeometry, Vector3 } from 'three';
import { PALETTE } from '../../../data/palette';
import type { ColoredPart } from '../../../utils/mergeColoredParts';
import { tube, turned } from '../../world/kit/shapes';
import { HAND_DROP } from '../Player/playerRig';
import type { Folk } from './Folk';

/**
 * How far forwards the forearm points while the can hangs level, in radians from straight down,
 * and how far it is tipped to pour. The pose `water` and the can go together.
 */
export const LEVEL = 1.78;
export const TIP = 0.6;

/** The can has to be lifted every so often, for so long. */
const REFILL = { every: 11, long: 1.5 } as const;

/** How much somebody pours at this moment, 0 to 1: not while they greet, make way or lift the can. */
export function pourOf(person: Folk): number {
  if (person.placement.task !== 'water') return 0;
  const at = person.clock % REFILL.every;
  const lifted = Math.min(at / 0.4, (REFILL.long - at) / 0.4, 1);
  return Math.max(1 - Math.max(person.heed, person.astir, lifted, 0) * 1.25, 0);
}

/** The middle of the sprinkler in the can's own coordinates: its handle at the origin, front to -Z. */
const ROSE = new Vector3(0, -0.075, -0.45);
const NECK = new Vector3(0, -0.29, -0.13);

const inForearm = (spot: Vector3): Vector3 => {
  const turned = spot.clone().applyAxisAngle(new Vector3(1, 0, 0), -LEVEL);
  turned.y -= HAND_DROP;
  return turned;
};
/** Where the water comes out, and a spot behind it in the spout, in the forearm's coordinates. */
export const SPRINKLER = { rose: inForearm(ROSE), neck: inForearm(NECK) } as const;

/** Bình tưới: a can of zinc with a long spout and a sprinkler on its end, as held in the hand. */
export function createWateringCan(): ColoredPart[] {
  const parts: ColoredPart[] = [
    {
      geometry: turned(
        [
          [0, -0.36],
          [0.115, -0.36],
          [0.122, -0.24],
          [0.112, -0.13],
          [0.05, -0.115],
          [0, -0.112],
        ],
        10,
      ),
      color: PALETTE.steel,
    },
    // The band round its foot, the spout with its stay, and the sprinkler.
    {
      geometry: new TorusGeometry(0.118, 0.009, 3, 10).rotateX(Math.PI / 2).translate(0, -0.33, 0),
      color: '#8FA3AB',
    },
    {
      geometry: tube([0, -0.31, -0.1], [0, ROSE.y - 0.01, ROSE.z + 0.03], 0.026, 6, 0.016),
      color: PALETTE.steel,
    },
    {
      geometry: tube([0, -0.14, -0.09], [0, -0.17, -0.28], 0.007, 3),
      color: '#8FA3AB',
    },
    {
      geometry: turned(
        [
          [0.016, 0],
          [0.052, 0.05],
          [0, 0.062],
        ],
        8,
      )
        .rotateX(-Math.PI / 2 + 0.35)
        .translate(ROSE.x, ROSE.y - 0.012, ROSE.z + 0.04),
      color: '#B8863B',
    },
    {
      geometry: new TorusGeometry(0.115, 0.011, 4, 8, Math.PI)
        .rotateY(Math.PI / 2)
        .translate(0, -0.12, 0),
      color: '#8FA3AB',
    },
  ];
  for (const { geometry } of parts) geometry.rotateX(-LEVEL);
  return parts;
}
