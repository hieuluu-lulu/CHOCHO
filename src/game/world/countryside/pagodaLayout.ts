import { PALETTE } from '../../../data/palette';
import type { RitePlace } from '../../pastimes/Worship';
import type { PavedStrip } from '../createGround';
import type { LeafGround } from '../../entities/Leaves/LeafFall';
import { BODHI_BED, BODHI_CROWN } from '../kit/bodhiTree';
import { MAIN_HALL } from '../kit/mainHall';
import { BANYAN_CROWN } from '../kit/oldBanyan';
import { area, FACING } from '../neighborhood/layout';
import { PAGODA } from './eastLayout';

/**
 * Chùa Sen, between the school and the tea hill, its back to the canal and its gate towards the
 * lake. Everything lies on one line from the gate to the Buddha: the court, the burner, the steps
 * and the hall.
 *
 *     x = 119     126      134  139          151
 *          +-------------------------------+   <- z = -78
 *          |  tower                        |
 *          |  +--------+          bồ đề    |
 *          |  | altar  :steps  burner    gate   <- z = -53
 *          |  +--------+     heap  đa      |
 *          |  house        pond of Quan Âm |
 *          +-------------------------------+   <- z = -28
 */

/** The land of the precinct lies this much higher than the fields. */
export const PAGODA_LEVEL = 0.2;
export const PAGODA_MIDDLE = (PAGODA.minZ + PAGODA.maxZ) / 2;
/** The middle of the great hall, which looks east. */
export const HALL_SPOT = { x: 126, z: PAGODA_MIDDLE } as const;
export const BURNER = { x: 138.8, z: PAGODA_MIDDLE } as const;
export const PAGODA_GATE = { x: PAGODA.maxX - 0.8, z: PAGODA_MIDDLE } as const;
export const GUANYIN_POND = { x: 141.4, z: -36.6, halfX: 4, halfZ: 3.2 } as const;
/** The two old trees shade the court from either side: cây đề to the north, cây đa to the south. */
export const BODHI = { x: 144.6, z: -63.6 } as const;
export const BANYAN = { x: 146, z: -43.4 } as const;

/** Where their leaves fall, and where the novice sweeps them together. No leaf lies on the pond. */
export const PAGODA_LEAVES: LeafGround = {
  trees: [
    { kind: 'banyan', ...BANYAN, reach: BANYAN_CROWN.reach, from: 5, to: 8, trunk: 1.3 },
    {
      kind: 'bodhi',
      ...BODHI,
      reach: BODHI_CROWN.reach,
      from: 5,
      to: 8.5,
      trunk: BODHI_BED.radius + 0.1,
    },
  ],
  heap: { x: 139.2, z: -46.2, radius: 0.72, height: 0.34 },
  clear: [
    area(
      GUANYIN_POND.x - GUANYIN_POND.halfX - 0.4,
      GUANYIN_POND.z - GUANYIN_POND.halfZ - 0.4,
      GUANYIN_POND.x + GUANYIN_POND.halfX + 0.4,
      GUANYIN_POND.z + GUANYIN_POND.halfZ + 0.4,
    ),
  ],
};

/** A spot of the hall's own plan, `ahead` of its middle towards the steps, in the world. */
export const inHall = (
  aside: number,
  ahead: number,
): { readonly x: number; readonly z: number } => ({
  x: HALL_SPOT.x + ahead,
  z: HALL_SPOT.z - aside,
});

const FLOOR = PAGODA_LEVEL + MAIN_HALL.floor;
/** The cushion in the middle, before the altar, is for whoever comes to pray. */
export const PRAYER_CUSHION = inHall(0, 0.9);
/** Others kneel to either side of it. */
export const CUSHIONS = [-3, -1.5, 1.5, 3].flatMap((aside) =>
  [0.5, 2.1].map((ahead) => inHall(aside, ahead)),
);
/** Where the monk sits who keeps time on the wooden fish, on one side of the altar. */
export const CHANTER = inHall(-3.9, -0.9);

/** Where one offers incense, kneels, and puts down what one has brought. */
export const PAGODA_RITES: readonly RitePlace[] = [
  {
    rite: 'incense',
    x: BURNER.x + 1.25,
    z: BURNER.z,
    yaw: FACING.west,
    floor: PAGODA_LEVEL,
    height: 0,
    focus: { x: BURNER.x, y: PAGODA_LEVEL + 1.22, z: BURNER.z },
  },
  {
    rite: 'prayer',
    ...PRAYER_CUSHION,
    yaw: FACING.west,
    floor: FLOOR,
    height: 0.08,
    focus: { x: HALL_SPOT.x - 3.6, y: FLOOR + 2.4, z: HALL_SPOT.z },
  },
  {
    rite: 'offering',
    ...inHall(1.5, -0.7),
    yaw: FACING.west,
    floor: FLOOR,
    height: 0,
    focus: { ...inHall(1.5, -1.72), y: FLOOR + MAIN_HALL.table.height },
  },
];

const SLAB = 1.3;
/** The court between the steps and the gate, with slabs of stone down its middle. */
export const PAGODA_PAVING: readonly PavedStrip[] = [
  {
    ...area(134.8, PAGODA_MIDDLE - 9, 149.4, PAGODA_MIDDLE - SLAB),
    tint: PALETTE.wallPink,
    level: PAGODA_LEVEL,
  },
  {
    ...area(134.8, PAGODA_MIDDLE - SLAB, PAGODA.maxX, PAGODA_MIDDLE + SLAB),
    tint: PALETTE.sunlitCream,
    level: PAGODA_LEVEL,
  },
  {
    ...area(134.8, PAGODA_MIDDLE + SLAB, 149.4, PAGODA_MIDDLE + 9),
    tint: PALETTE.wallPink,
    level: PAGODA_LEVEL,
  },
];

/** Outside the gate they sell what one brings: flowers, and fruit. */
export const PAGODA_VENDORS = [
  { x: 153.6, z: PAGODA_MIDDLE - 5.4, yaw: FACING.east, goods: 'flowers', color: '#F2B632' },
  { x: 153.6, z: PAGODA_MIDDLE + 5.4, yaw: FACING.east, goods: 'fruit', color: '#E86F9A' },
] as const;
