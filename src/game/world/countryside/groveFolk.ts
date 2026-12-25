import type { FolkGroup } from '../../../data/folk';
import { HUT_BENCH } from '../kit/birdHut';
import { FACING } from '../neighborhood/layout';
import { STOOL, WEAVERS } from './buildGrove';
import { BIRD_HUT } from './groveLayout';

/** Who one meets among the bamboo: those who look at the egrets, and those who weave baskets. */
export const GROVE_FOLK: readonly FolkGroup[] = [
  {
    id: 'bird-watchers',
    people: [
      // Who has looked after the egrets for forty years, on the bench in the hut.
      {
        task: 'sit',
        x: BIRD_HUT.x - HUT_BENCH.x,
        z: BIRD_HUT.z - HUT_BENCH.z,
        yaw: FACING.east - 0.4,
        seed: 2301,
        old: true,
        hat: 'none',
        hold: 'none',
        seat: HUT_BENCH.height,
      },
      { task: 'chat', x: -15.4, z: -225.6, yaw: 1.9, seed: 2302, hold: 'none', hat: 'cap' },
      { task: 'chat', x: -16.6, z: -225.2, yaw: 1.9 + Math.PI, seed: 2305, hold: 'none' },
      {
        task: 'play',
        child: true,
        x: -10.4,
        z: -225,
        yaw: 0,
        seed: 2304,
        route: [
          [-10.4, -225],
          [-6, -225.2],
          [-4.2, -226.2],
          [-9, -226.6],
        ],
      },
    ],
  },
  {
    id: 'basket-weavers',
    people: [
      ...WEAVERS.map(({ x, z, yaw }, index) => ({
        task: 'weave' as const,
        x,
        z,
        yaw,
        seed: 2311 + index * 2,
        old: index === 1,
        hat: index === 0 ? ('leaf' as const) : ('none' as const),
        seat: STOOL,
      })),
      // Off to the market with what is ready.
      {
        task: 'carry',
        x: 23.4,
        z: -207.6,
        yaw: 0,
        seed: 2321,
        hat: 'leaf',
        back: true,
        route: [
          [23.4, -207.6],
          [19.8, -202.6],
          [20.9, -192],
          [20.4, -182.4],
        ],
      },
    ],
  },
];
