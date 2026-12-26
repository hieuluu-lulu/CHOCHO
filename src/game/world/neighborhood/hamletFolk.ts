import type { FolkGroup, FolkPlacement } from '../../../data/folk';
import { XOM_BEN, XOM_CHUA, XOM_DUOI, type HamletSite } from '../countryside/hamletLayout';
import { stroller } from './crowds';
import { FACING } from './layout';

/** Whoever is at home by day in the three hamlets: those who are too old or too young to work. */

/** Somebody up and down the lane, at so much to its side. */
const along = (
  { lane }: HamletSite,
  seed: number,
  [from, to]: readonly [from: number, to: number],
  aside: number,
  more: Partial<FolkPlacement> = {},
): FolkPlacement =>
  stroller(
    seed,
    [
      [lane.x + aside, from],
      [lane.x + aside, to],
    ],
    { back: true, ...more },
  );

/** Two who have stopped at a fence to talk. */
const chat = ({ lane }: HamletSite, seed: number, z: number, aside: number): FolkPlacement[] =>
  [-1, 1].map((way, index) => ({
    task: 'chat',
    x: lane.x + aside,
    z: z + way * 0.52,
    yaw: way < 0 ? FACING.south : FACING.north,
    seed: seed + index,
    hold: index === 0 ? 'basket' : 'none',
  }));

/** Children who chase each other round and round, on the one side of the lane. */
const children = ({ lane }: HamletSite, seed: number, z: number): FolkPlacement[] =>
  [0, 2].map((start, index) => {
    const ring = [
      [lane.x - 1, z - 1.7],
      [lane.x + 0.05, z - 1.7],
      [lane.x + 0.05, z + 1.7],
      [lane.x - 1, z + 1.7],
    ] as const;
    const at = (corner: number) => ring[(start + corner) % ring.length] ?? ring[0];
    return stroller(seed + index, [at(0), at(1), at(2), at(3)], { task: 'play', child: true });
  });

/** By the fence, with a basket that is not finished. */
const weaver = ({ lane }: HamletSite, seed: number, z: number, side: 1 | -1): FolkPlacement => ({
  task: 'weave',
  x: lane.x + side * 0.98,
  z,
  yaw: side > 0 ? FACING.west : FACING.east,
  seed,
  seat: 0.2,
  hold: 'weaving',
  old: true,
});

export const HAMLET_FOLK: readonly FolkGroup[] = [
  {
    id: 'xom-ben',
    people: [
      along(XOM_BEN, 2601, [14.6, 27.4], 0.3, { hold: 'basket', hat: 'leaf' }),
      ...chat(XOM_BEN, 2602, 21.8, -0.95),
      weaver(XOM_BEN, 2604, 30.4, 1),
      ...children(XOM_BEN, 2605, 34.8),
    ],
  },
  {
    id: 'xom-duoi',
    people: [
      ...children(XOM_DUOI, 2611, 17.2),
      weaver(XOM_DUOI, 2613, 21.4, -1),
      along(XOM_DUOI, 2614, [22.8, 32.2], 0.35, { task: 'carry', hat: 'leaf' }),
      ...chat(XOM_DUOI, 2615, 26.4, -0.95),
    ],
  },
  {
    id: 'xom-chua',
    people: [
      { task: 'sweep', x: XOM_CHUA.lane.x - 0.7, z: 16.6, yaw: 0.5, seed: 2621, old: true },
      along(XOM_CHUA, 2622, [20.2, 30.6], 0.35, { old: true, hold: 'bag' }),
      ...chat(XOM_CHUA, 2623, 25.6, -0.95),
      ...children(XOM_CHUA, 2625, 35),
    ],
  },
];
