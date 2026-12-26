import { addCommunalHouse } from '../kit/communalHouse';
import { addCountryGate, COUNTRY_GATE_PILLAR } from '../kit/countryGate';
import { addFestivalFlag, addIncenseUrn, addStele } from '../kit/festival';
import { addArecaPalm } from '../kit/palms';
import { addShadeTree } from '../kit/plants';
import { addPottedPlant, addStoneBench } from '../kit/props';
import { addWall } from '../kit/walls';
import type { WorldBuilder } from '../WorldBuilder';
import { FACING, FENCE, PRECINCT, run } from './layout';

/** The gate of the yard, right across the dike road and a little to the right of the village's. */
export const YARD_GATE = { x: -24, z: PRECINCT.north + FENCE / 2, width: 3.2 } as const;
/** The communal house stands at the back of its yard and looks out over the road to the village. */
export const COMMUNAL_HOUSE = { x: YARD_GATE.x, z: 28 } as const;
/** In the shade of the banyan in its yard children have drawn a board for ô ăn quan. */
export const GAME_BOARD = { x: -29.8, z: 16.6, floor: 0 } as const;
/** Low enough to look over: whoever comes out of the village sees who is in the yard. */
const WALL = 0.85;

/**
 * Sân đình: the walled yard of the communal house among the southern paddies, across the dike road
 * from the village gate. Its gate, a flag, the old banyan, an incense burner, a stele, and the hall
 * at the back of it.
 */
export function buildCommunalYard(world: WorldBuilder): void {
  addWalls(world);
  addCommunalHouse(world, { ...COMMUNAL_HOUSE, yaw: FACING.north });
  addIncenseUrn(world, { x: YARD_GATE.x, z: 19.8 });
  addFestivalFlag(world, { x: -14.6, z: 16.8 });
  addShadeTree(world, { x: -33.6, z: 18, banyan: true });
  addStele(world, { x: -12.4, z: 24, yaw: FACING.north });
  addStoneBench(world, { x: -10.4, z: 20, yaw: FACING.west });
  addStoneBench(world, { x: -37.6, z: 23.6, yaw: FACING.east });
  for (const side of [-1, 1]) {
    const x = YARD_GATE.x + side * 7.2;
    addPottedPlant(world, { x, z: 22.4, kind: side < 0 ? 'spiky' : 'bush' });
    addPottedPlant(world, { x: YARD_GATE.x + side * 2.3, z: 14.6, kind: 'bush' });
    // Behind the hall, over its roof.
    addArecaPalm(world, {
      x: YARD_GATE.x + side * 12.9,
      z: 29.8,
      yaw: side,
      height: 7.2 + side * 0.4,
    });
  }
}

function addWalls(world: WorldBuilder): void {
  const { west, east, north, south } = PRECINCT;
  const half = FENCE / 2;
  const wall = (x1: number, z1: number, x2: number, z2: number): void => {
    addWall(world, { ...run(x1, z1, x2, z2), height: WALL });
  };
  const gate = YARD_GATE.width / 2 + COUNTRY_GATE_PILLAR;
  wall(west, YARD_GATE.z, YARD_GATE.x - gate, YARD_GATE.z);
  wall(YARD_GATE.x + gate, YARD_GATE.z, east, YARD_GATE.z);
  wall(west + half, north + FENCE, west + half, south);
  wall(east - half, north + FENCE, east - half, south);
  wall(west, south - half, east, south - half);
  addCountryGate(world, { ...YARD_GATE, yaw: FACING.north, style: 'tile' });
}
