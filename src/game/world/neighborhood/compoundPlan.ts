import { PALETTE } from '../../../data/palette';
import { addBambooBed } from '../kit/bambooBed';
import { addClayJar, addDryingTray, addHaystack } from '../kit/farmyard';
import { addArecaPalm } from '../kit/palms';
import { addBananaPlant } from '../kit/banana';
import { addShed } from '../kit/sheds';
import { VERANDA_FLOOR } from '../kit/countryHouseFrame';
import { addKeepsakeShelf, addSideboard, addWardrobe } from '../kit/homeFurniture';
import { addCeilingLamp, addHammock, addHatPegs, addHomeAltar, addTeaTable } from '../kit/homeRoom';
import type { CompoundOptions } from './compounds';
import { HOME } from './homePlan';
import { CROSS, EDGE, FACING, LANE, MAIN } from './layout';

/** The village shop on the corner of the crossroads, its front on the main lane. */
export const SHOP = { front: 2.7, back: 6.3, north: -17.9, south: -12.7 } as const;
/** The path along the pond, from the main lane to the east lane. */
export const POND_PATH = { minZ: -33.4, maxZ: -31.4 } as const;
/** How far from the middle the compounds on the main lane reach; the corner compounds lie beyond. */
export const BLOCK_SPLIT = 14;
/** Where compound A ends and B begins, and where D ends towards the shop. */
export const A_NORTH = -9.6;
export const D_NORTH = -12.2;

const BANANA = 1.6;
/** Tints for roofs whose tiles have seen more rain than the rest. */
export const WEATHERED = PALETTE.stone;
const FADED = PALETTE.wallPink;

/**
 * A: first on the left behind the village gate, where the player lives. Areca palms in the corner of
 * its yard, and the water jar between them, by the vegetable beds; the door is open, and everything
 * of the player's is inside.
 */
export const HOME_COMPOUND: CompoundOptions = {
  x: -MAIN,
  z: (A_NORTH + EDGE.south - 1.4) / 2,
  yaw: FACING.east,
  width: EDGE.south - 1.4 - A_NORTH,
  fence: 'hedge',
  gate: { offset: 1.6, width: 2, style: 'tile' },
  house: {
    width: HOME.house.width,
    wall: PALETTE.limewash,
    yard: 4,
    furnish(room) {
      const y = VERANDA_FLOOR;
      addBambooBed(room, { x: HOME.bed.x, y, z: HOME.bed.z, made: true });
      addHomeAltar(room, { ...HOME.altar, y });
      addWardrobe(room, { ...HOME.wardrobe, y });
      addKeepsakeShelf(room, { ...HOME.shelf, y });
      addSideboard(room, { ...HOME.sideboard, y, yaw: -Math.PI / 2 });
      addTeaTable(room, { ...HOME.table, y });
      addHammock(room, { ...HOME.hammock, y });
      addCeilingLamp(room, { ...HOME.lamp, y });
      // The board looks into the room: along it one goes back towards the bed.
      const { x, y: high, z } = HOME.hats;
      const pegs = z.map((each) => each - z[0]);
      addHatPegs(
        room,
        { x, y: y + high, z: z[0], yaw: Math.PI / 2 },
        pegs.map((peg) => -peg),
      );
    },
  },
  brick: [-0.7, 3.5],
  furnish(world) {
    addArecaPalm(world, { x: -3.1, z: 1.4, height: 6.8 });
    addArecaPalm(world, { x: -1.6, z: 1.2, yaw: 2.1, height: 6 });
    addClayJar(world, HOME.jar);
    addDryingTray(world, { x: 3.1, z: 1.1, yaw: 0.4, load: 'rice' });
    addDryingTray(world, { x: 3.1, z: 2.2, yaw: 1.9, load: 'chili' });
  },
};

/** B: the corner of the crossroads, behind a low brick wall. Vàng's home. */
export const VANG_COMPOUND: CompoundOptions = {
  x: -MAIN,
  z: (CROSS.south + A_NORTH) / 2,
  yaw: FACING.east,
  width: A_NORTH - CROSS.south,
  fence: 'brick',
  gate: { offset: 0, width: 2.4, style: 'tile' },
  house: { width: 7.4, wall: PALETTE.wallWhite, roof: WEATHERED, yard: 4.2 },
  furnish(world) {
    addBambooBed(world, { x: 2.9, z: 3.1 });
    addClayJar(world, { x: -3.5, z: 3.6 });
    addArecaPalm(world, { x: -3.5, z: 1.2, yaw: 0.8 });
  },
};

/**
 * C: in the south-west corner, behind woven bamboo. A path beside the house leads to the garden
 * with its haystack and kitchen hut.
 */
export const COMPOUND_C: CompoundOptions = {
  x: (EDGE.west - BLOCK_SPLIT) / 2,
  z: CROSS.south,
  yaw: FACING.north,
  width: -BLOCK_SPLIT - EDGE.west,
  fence: 'bamboo',
  gate: { offset: 1.6, width: 2, style: 'bamboo' },
  house: { offset: -0.6, width: 6.6, wall: PALETTE.sunlitCream, yard: 4.4 },
  furnish(world) {
    addArecaPalm(world, { x: -3.3, z: 1.3, yaw: 1.3, height: 7.2 });
    addClayJar(world, { x: -3.2, z: 3.8 });
    addDryingTray(world, { x: -1.3, z: 2.4, yaw: 0.7, load: 'peanut' });
    addHaystack(world, { x: -1.7, z: 12.9 });
    addShed(world, { x: 1.9, z: 14.3 });
    addBananaPlant(world, { x: -3.2, z: 15.2, yaw: 0.6, scale: BANANA, solid: true });
  },
};

/** D: first on the right behind the village gate. A haystack in its yard. */
export const COMPOUND_D: CompoundOptions = {
  x: MAIN,
  z: (D_NORTH + EDGE.south - 1.4) / 2,
  yaw: FACING.west,
  width: EDGE.south - 1.4 - D_NORTH,
  fence: 'bamboo',
  gate: { offset: 3, width: 2, style: 'bamboo' },
  house: { offset: -0.6, width: 8.6, wall: PALETTE.limewash, roof: FADED, yard: 4.4 },
  brick: [-1.9, 4.75],
  furnish(world) {
    addHaystack(world, { x: -3.6, z: 2.4 });
    addDryingTray(world, { x: 0.4, z: 2.2, yaw: 1.1, load: 'rice' });
    addDryingTray(world, { x: -0.9, z: 3.4, yaw: 2.6, load: 'rice' });
    addClayJar(world, { x: 4.5, z: 5.3 });
    addArecaPalm(world, { x: 4.6, z: 7.6, yaw: 2.9, height: 6.2 });
  },
};

/**
 * E: in the south-east corner, looking out over the paddies. A path beside the house leads to the
 * areca palms behind it.
 */
export const COMPOUND_E: CompoundOptions = {
  x: (EDGE.east + BLOCK_SPLIT) / 2,
  z: CROSS.south,
  yaw: FACING.north,
  width: EDGE.east - BLOCK_SPLIT,
  fence: 'hedge',
  gate: { offset: -1.6, width: 2, style: 'tile' },
  house: { offset: 0.6, width: 6.6, wall: PALETTE.wallMint, yard: 4.4 },
  furnish(world) {
    addClayJar(world, { x: 3.2, z: 3.8 });
    addDryingTray(world, { x: 1.2, z: 2.5, yaw: 0.3, load: 'chili' });
    addShed(world, { x: -1.9, z: 14.3, roof: 'tile' });
    addArecaPalm(world, { x: 3.1, z: 11.8, yaw: 0.5, height: 6.9 });
    addArecaPalm(world, { x: 3.3, z: 13.6, yaw: 2.2, height: 6.1 });
    addArecaPalm(world, { x: 3, z: 15.3, yaw: 4, height: 7.3 });
    addBananaPlant(world, { x: 1.4, z: 15.4, yaw: 1.4, scale: BANANA, solid: true });
  },
};

/** K: the big house north of the pond, with its kitchen wing; it faces south, over the water. */
const COMPOUND_K: CompoundOptions = {
  x: (MAIN + LANE) / 2,
  z: POND_PATH.minZ,
  yaw: FACING.south,
  width: LANE - MAIN,
  fence: 'hedge',
  gate: { offset: 3.5, width: 2.2, style: 'tile' },
  house: { offset: 1, width: 9, wall: PALETTE.limewash, annex: 'left', yard: 3 },
  brick: [-4.6, 5.6],
  furnish(world) {
    addHaystack(world, { x: -6.2, z: 2.3 });
    addClayJar(world, { x: -5.6, z: 4.2 });
    addDryingTray(world, { x: 0, z: 1.9, yaw: 0.9, load: 'rice' });
    addDryingTray(world, { x: -1.7, z: 2.1, yaw: 2.2, load: 'peanut' });
    addArecaPalm(world, { x: 7.2, z: 1.1, yaw: 0.2, height: 7 });
    addArecaPalm(world, { x: 6.9, z: 4.4, yaw: 1.7, height: 6.3 });
    addArecaPalm(world, { x: 6.9, z: 7.2, yaw: 3.3, height: 6.7 });
  },
};

/** The compounds south of the cross lane, clockwise from the village gate. */
export const SOUTH_COMPOUNDS: readonly CompoundOptions[] = [
  HOME_COMPOUND,
  VANG_COMPOUND,
  COMPOUND_C,
  COMPOUND_D,
  COMPOUND_E,
];
export const POND_COMPOUND = COMPOUND_K;
export const ALL_COMPOUNDS: readonly CompoundOptions[] = [...SOUTH_COMPOUNDS, COMPOUND_K];
