import { addUtilityPole, addWires, UTILITY_POLE_RADIUS } from '../kit/utilities';
import type { WorldBuilder } from '../WorldBuilder';
import { SOUTH } from '../countryside/southLayout';
import { POND } from './buildPondBlock';
import { BACK, DITCH, FACING, MAIN, ROAD, VERGE } from './layout';

type Spot = readonly [x: number, z: number];

/** On the verge of the main lane, clear of its surface and of the fences. */
const KERB = MAIN - VERGE / 2;
/** Right up against the kerb of the pond: a gap between the two would be one to get wedged in. */
const POND_EDGE = POND.x - POND.sizeX / 2 - UTILITY_POLE_RADIUS;

/**
 * The line comes in across the paddies, crosses the dike road beside the village gate and runs up
 * the main lane. Poles stand clear of every gate and opening; the one beyond the canal is scenery.
 */
export const POLES = {
  farField: [4.6, 54],
  midField: [4.6, 37],
  nearField: [4.6, 21],
  road: [4.6, (ROAD.south + DITCH.north) / 2],
  gate: [4.6, 2.6],
  laneSouth: [KERB, -7.6],
  crossroads: [-KERB, -22.4],
  pond: [POND_EDGE, -30],
  back: [KERB, BACK + 0.5],
} as const satisfies Record<string, Spot>;

const WIRES: readonly (readonly [keyof typeof POLES, keyof typeof POLES])[] = [
  ['farField', 'midField'],
  ['midField', 'nearField'],
  ['nearField', 'road'],
  ['road', 'gate'],
  ['gate', 'laneSouth'],
  ['laneSouth', 'crossroads'],
  ['crossroads', 'pond'],
  ['pond', 'back'],
];

/** The poles in the village carry a street lamp, which hangs out over the way beside them. */
const LAMPS: Partial<Record<keyof typeof POLES, number>> = {
  road: FACING.north,
  gate: FACING.west,
  laneSouth: FACING.west,
  crossroads: FACING.east,
  pond: FACING.west,
  back: FACING.west,
};

/** Utility poles and the wires strung between them. */
export function buildUtilities(world: WorldBuilder): void {
  for (const [name, [x, z]] of Object.entries(POLES)) {
    // The crossarm lies across the first wire that the pole carries.
    const wire = WIRES.find((ends) => ends.includes(name as keyof typeof POLES));
    const lamp = LAMPS[name as keyof typeof POLES];
    const [from, to] = wire
      ? [POLES[wire[0]], POLES[wire[1]]]
      : [
          [0, 0],
          [0, 1],
        ];
    const yaw = Math.atan2(-(to[1] - from[1]), to[0] - from[0]) + Math.PI / 2;
    addUtilityPole(world, {
      x,
      z,
      yaw,
      solid: z < SOUTH.south,
      ...(lamp === undefined ? {} : { lamp: lamp - yaw }),
    });
  }
  for (const [from, to] of WIRES) addWires(world, POLES[from], POLES[to]);
}
