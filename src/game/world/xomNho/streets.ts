import { PALETTE } from '../../../data/palette';
import { ALLEYS, COURTYARD, PASSAGE } from '../../../data/xomNho';
import { addUtilityPole, addWires } from '../kit/street';
import { FACING, type BuildContext } from './context';

type Spot = readonly [x: number, z: number];

/** Utility poles, kept to the edges of the alleys. */
const JUNCTION: Spot = [-3.6, -0.7];
const MAIN_SOUTH: Spot = [2.2, -8.4];
const MAIN_NORTH: Spot = [2.2, -29.8];
const LOWER_WEST: Spot = [-15, -0.7];
const LOWER_EAST: Spot = [15, -0.7];
const WEST_SOUTH: Spot = [-25.6, -12];
const WEST_NORTH: Spot = [-25.6, -30];
const EAST_SOUTH: Spot = [25.6, -12];
const EAST_NORTH: Spot = [25.6, -30];
const COURT: Spot = [-3.3, -31.7];

/** All paved ground, and the poles and wires that run above it. */
export function buildStreets({ level }: BuildContext): void {
  const ground = level.chunk('ground', { castShadow: false });
  for (const alley of Object.values(ALLEYS)) ground.floor(PALETTE.white, 'paving', alley);
  ground.floor(PALETTE.courtTile, 'tiles', COURTYARD);
  ground.floor(PALETTE.concrete, 'plaster', PASSAGE);
  // Kerbs along the main alley, low enough to walk over.
  ground.place({}, (prop) => {
    const { main } = ALLEYS;
    const length = main.maxZ - main.minZ;
    for (const side of [-1, 1]) {
      prop.box(
        PALETTE.stone,
        0.16,
        0.05,
        length,
        {
          x: side * (main.maxX - 0.08),
          z: main.minZ + length / 2,
        },
        'plaster',
      );
    }
  });

  const street = level.chunk('street');
  const pole = ([x, z]: Spot, lamp: number, speakers = false): void => {
    addUtilityPole(street, { x, z, lamp, speakers });
  };
  pole(JUNCTION, FACING.north, true);
  pole(MAIN_SOUTH, FACING.west);
  pole(MAIN_NORTH, FACING.west);
  pole(LOWER_WEST, FACING.north);
  pole(LOWER_EAST, FACING.north);
  pole(WEST_SOUTH, FACING.east);
  pole(WEST_NORTH, FACING.east);
  pole(EAST_SOUTH, FACING.west);
  pole(EAST_NORTH, FACING.west);
  pole(COURT, FACING.north, true);

  for (const [from, to] of [
    [LOWER_WEST, JUNCTION],
    [JUNCTION, MAIN_SOUTH],
    [MAIN_SOUTH, MAIN_NORTH],
    [MAIN_NORTH, COURT],
    [LOWER_WEST, WEST_SOUTH],
    [WEST_SOUTH, WEST_NORTH],
    [LOWER_EAST, EAST_SOUTH],
    [EAST_SOUTH, EAST_NORTH],
  ] as const) {
    addWires(street, from, to);
  }
}
