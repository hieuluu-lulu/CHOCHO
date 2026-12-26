import { HAMLET_FRONT, XOM_BEN, XOM_CHUA, XOM_DUOI } from '../countryside/hamletLayout';
import { addBambooClump } from '../kit/bamboo';
import { addBananaPlant } from '../kit/banana';
import { addClayJar } from '../kit/farmyard';
import { addArecaPalm } from '../kit/palms';
import { addTree } from '../kit/plants';
import { addStoneBench } from '../kit/props';
import { addSignpost } from '../kit/signs';
import type { WorldBuilder } from '../WorldBuilder';
import { addCompound, addFence, type CompoundOptions } from './compounds';
import { HAMLETS, lotDepth } from './hamlets';
import { DITCH, FACING, HEDGE } from './layout';

/** A signpost stands at this side of a lane, on the road's edge. */
const SIGN = { aside: 2.5, z: DITCH.north - 0.75 } as const;

/** At the corner of the road: which hamlet it is. */
function addSign(world: WorldBuilder, x: number, text: string): void {
  addSignpost(world, {
    x: x + SIGN.aside,
    z: SIGN.z,
    yaw: FACING.north,
    arms: [{ text, towards: 'right' }],
  });
}

/** The fences between lots that lie side by side along a lane, and at both ends of the row. */
function addSides(world: WorldBuilder, row: readonly CompoundOptions[], back: number): void {
  const [first] = row;
  if (!first) return;
  const { x, width, yaw } = first;
  const away = yaw === FACING.east ? -1 : 1;
  const from = first.z - width / 2;
  for (let side = 0; side <= row.length; side += 1) {
    const z = from + side * width;
    // Up to the lane's own fence, and no farther than the front wall of the houses.
    addFence(world, side % 2 === 0 ? 'hedge' : 'bamboo', x + away * HEDGE, z, back, z);
  }
}

/** A lane between two rows of houses, with a tree and a bench where it ends at the canal. */
function buildLane(world: WorldBuilder, site: typeof XOM_BEN, lots: readonly CompoundOptions[]) {
  for (const lot of lots) addCompound(world, lot);
  const [west, east] = [lots.slice(0, 3), lots.slice(3)];
  for (const [row, away] of [
    [west, -1],
    [east, 1],
  ] as const) {
    const [first] = row;
    if (first) addSides(world, row, first.x + away * (lotDepth(first.house.yard) - 0.1));
  }
  addStoneBench(world, { x: site.lane.x, z: site.lane.south - 0.1, yaw: FACING.north });
}

export function buildXomBen(world: WorldBuilder): void {
  buildLane(world, XOM_BEN, HAMLETS.ben);
  addSign(world, XOM_BEN.lane.x, 'XÓM BẾN');
}

export function buildXomChua(world: WorldBuilder): void {
  buildLane(world, XOM_CHUA, HAMLETS.chua);
  addSign(world, XOM_CHUA.lane.x, 'XÓM CHÙA');
  addBambooClump(world, { x: 189.6, z: 15.4 });
  addTree(world, { x: 161.6, z: 13.4, scale: 1.7, solid: true });
}

/** Two rows, back to back: palms and bananas grow in the strip of gardens between them. */
export function buildXomDuoi(world: WorldBuilder): void {
  const { grounds, lane } = XOM_DUOI;
  for (const lot of HAMLETS.duoi) addCompound(world, lot);
  addSign(world, lane.x, 'XÓM DƯỚI');
  const [north, south] = [HAMLET_FRONT + HEDGE, grounds.maxZ - 0.7 - HEDGE];
  for (const { x, width } of HAMLETS.duoi.slice(0, 3))
    for (const side of [-1, 1]) {
      const at = x + side * (width / 2 - HEDGE / 2 + (side < 0 ? 0 : 0.1));
      const inner = side > 0 && at < grounds.maxX - 1 && at > lane.x;
      // Neighbours have one hedge between them.
      if (!inner) addFence(world, 'hedge', at, north, at, south);
    }
  const back = HAMLET_FRONT + lotDepth(HAMLETS.duoi[0]?.house.yard ?? 0) + 1;
  for (const [x, height] of [
    [17.6, 7],
    [22.4, 6.2],
    [29, 7.4],
    [37.4, 6.6],
    [41.6, 7.2],
  ] as const)
    addArecaPalm(world, { x, z: back, yaw: x, height });
  for (const x of [19.9, 32.4, 39.4])
    addBananaPlant(world, { x, z: back, yaw: x, scale: 1.7, solid: true });
  addClayJar(world, { x: 34.4, z: back, lid: false });
}
