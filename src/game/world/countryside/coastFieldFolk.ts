import type { FolkGroup, FolkPlacement } from '../../../data/folk';
import { FACING } from '../neighborhood/layout';
import { RAKERS } from './buildCoastFields';
import { MELON_HUT, MELON_ROWS, MELON_STAND, SALT, SALT_WAY, SALT_YARD } from './coastFields';

const rakers = RAKERS.map(({ x, z, yaw }, index): FolkPlacement => ({
  task: 'rake',
  x,
  z,
  yaw,
  seed: 1901 + index,
  hat: 'leaf',
}));

/** Up and down the way of clay, with two baskets of salt on a pole. */
const carrier = (seed: number, side: number, from: number, to: number): FolkPlacement => ({
  task: 'carry',
  hold: 'salt',
  x: SALT_WAY.x + side,
  z: from,
  yaw: FACING.south,
  seed,
  hat: 'leaf',
  back: true,
  route: [
    [SALT_WAY.x + side, from],
    [SALT_WAY.x + side, to],
  ],
});

/** In the furrow between two rows of melons. */
const furrow = (row: number): number => MELON_ROWS.first + (row + 0.5) * MELON_ROWS.pitch;

/** Who works on the salt pans and among the watermelons. */
export const COAST_FOLK: readonly FolkGroup[] = [
  {
    id: 'salt-makers',
    people: [
      ...rakers,
      carrier(1911, -0.55, SALT.minZ + 2, SALT_YARD.minZ + 3),
      carrier(1912, 0.55, SALT_YARD.minZ + 5.6, SALT.minZ + 5),
      // A rest in the shade of the shed.
      {
        task: 'sit',
        x: SALT_YARD.maxX - 2.6,
        z: SALT_YARD.maxZ - 2.6,
        yaw: FACING.north,
        seed: 1914,
        hat: 'none',
        old: true,
        seat: 0.3,
      },
    ],
  },
  {
    id: 'melon-growers',
    people: [
      {
        task: 'sell',
        x: MELON_STAND.x,
        z: MELON_STAND.z - 0.85,
        yaw: FACING.south,
        seed: 1921,
        hat: 'leaf',
      },
      { task: 'pick', x: 218.4, z: furrow(2), yaw: FACING.north, seed: 1922, hold: 'none' },
      {
        task: 'water',
        x: 206,
        z: furrow(3),
        yaw: FACING.east,
        seed: 1923,
        hat: 'leaf',
        back: true,
        route: [
          [206, furrow(3)],
          [224, furrow(3)],
        ],
      },
      {
        task: 'chat',
        x: MELON_HUT.x + 0.4,
        z: MELON_HUT.z + 2.4,
        yaw: 0.6,
        seed: 1924,
        hold: 'none',
      },
      {
        task: 'chat',
        x: MELON_HUT.x - 0.2,
        z: MELON_HUT.z + 1.5,
        yaw: 0.6 + Math.PI,
        seed: 1925,
        hat: 'leaf',
        hold: 'none',
      },
    ],
  },
];
