import { addBambooClump } from '../kit/bamboo';
import { addBambooBridge } from '../kit/bambooBridge';
import { addFestivalFlag } from '../kit/festival';
import { addFieldHut } from '../kit/fieldHut';
import { addScarecrow } from '../kit/fieldProps';
import { addLotusField } from '../kit/lotusField';
import { addPavilion } from '../kit/pagoda';
import { addArecaPalm } from '../kit/palms';
import { addBananaPlant } from '../kit/banana';
import { addTree } from '../kit/plants';
import { addStoneBench } from '../kit/props';
import { addFishingPlace } from '../kit/fishingPlace';
import { addJetty, addReeds, JETTY_HEIGHT } from '../kit/riverside';
import { addSignpost } from '../kit/signs';
import { FACING } from '../neighborhood/layout';
import { buildWorkStall, TEA_STAND } from '../neighborhood/workPlaces';
import { CANAL_LEVEL } from '../terrain/Channel';
import type { WorldBuilder } from '../WorldBuilder';
import {
  EAST_CANAL,
  FISHING_DECK,
  HILL_TOP,
  LAKE,
  LAKE_DECKS,
  LAKE_FISHING,
  LAKE_WALK,
  PLANK_BRIDGE,
} from './eastLayout';
import { onLand } from './onLand';

const LAKE_MIDDLE = {
  x: (LAKE.minX + LAKE.maxX) / 2,
  z: (LAKE.minZ + LAKE.maxZ) / 2,
  halfX: (LAKE.maxX - LAKE.minX) / 2,
  halfZ: (LAKE.maxZ - LAKE.minZ) / 2,
} as const;
/** The pavilion stands at the end of the walk. */
export const LAKE_PAVILION = { x: LAKE_WALK.x, z: LAKE_WALK.z - LAKE_WALK.length - 2.9 } as const;

/** The bridge over the eastern canal, and signs where the ways leave the dike road. */
export function buildEastWays(world: WorldBuilder): void {
  addBambooBridge(world, { ...PLANK_BRIDGE });
  addBambooClump(world, { x: 110.4, z: -126.4 });
  addTree(world, { x: 119.4, z: -127, scale: 1.7, solid: true });
  addSignpost(world, {
    x: 104.4,
    z: -124,
    yaw: FACING.north,
    arms: [{ text: 'ĐỒI CHÈ', towards: 'left' }],
  });
  addSignpost(world, {
    x: 161.2,
    z: 3.5,
    yaw: FACING.south,
    arms: [
      { text: 'ĐỒI CHÈ', towards: 'left' },
      { text: 'CHÙA', towards: 'left' },
    ],
  });
  addSignpost(world, {
    x: 241.2,
    z: 3.5,
    yaw: FACING.south,
    arms: [
      { text: 'ĐẦM SEN', towards: 'left' },
      { text: 'BÃI BIỂN', towards: 'right' },
    ],
  });
  for (let z = -8; z > -170; z -= 12) {
    if (Math.abs(z - PLANK_BRIDGE.z) < 6) continue;
    addReeds(world, { x: EAST_CANAL.west + 0.8, y: CANAL_LEVEL, z, count: 5, spread: 0.4 });
    addReeds(world, { x: EAST_CANAL.east - 0.8, y: CANAL_LEVEL, z: z - 6, count: 5, spread: 0.4 });
  }
  for (const [x, z, yaw] of [
    [146, -86, FACING.south],
    [226, -90, FACING.south],
  ] as const) {
    onLand(world, { x, z }, () => {
      addFieldHut(world, { x, z, yaw });
    });
  }
  for (const [x, z, yaw] of [
    [130, -78, 1],
    [176, -7, 2.4],
    [222, -120, 0.6],
    [146, -160, 3.4],
  ] as const) {
    onLand(world, { x, z }, () => {
      addScarecrow(world, { x, z, yaw });
    });
  }
}

/** Shade trees on the slopes, at the top a flag that is seen from the village, and the scales. */
export function buildTeaHill(world: WorldBuilder): void {
  for (const [x, z, scale] of [
    [146, -112, 1.7],
    [156, -128, 1.9],
    [178, -132, 1.8],
    [197, -122, 1.6],
    [196, -94, 1.9],
    [176, -88, 1.7],
    [214, -104, 1.8],
    [150, -92, 1.6],
  ] as const) {
    onLand(world, { x, z }, () => {
      addTree(world, { x, z, scale, solid: true });
    });
  }
  buildWorkStall(world, TEA_STAND);
  const { x, z } = HILL_TOP;
  onLand(world, HILL_TOP, () => {
    addFestivalFlag(world, { x: x + 4.6, z: z - 2.4 });
    addStoneBench(world, { x: x - 2.4, z: z - 1.4, yaw: FACING.north });
    addStoneBench(world, { x: x + 1.2, z: z - 1.4, yaw: FACING.north });
    addTree(world, { x: x - 0.6, z: z + 0.6, scale: 2, solid: true });
  });
}

/** Lotus, reeds along the shore, and the walk that leads out to the pavilion. */
export function buildLake(world: WorldBuilder): void {
  const { x, z, length, width } = LAKE_WALK;
  const middle = z - length / 2 + 0.6;
  addBambooBridge(world, {
    x,
    z: middle,
    yaw: Math.PI / 2,
    length: length + 1.2,
    width,
    top: 0.28,
    rail: 0.8,
  });
  // Its bench along the far side, over the water.
  addPavilion(world, { ...LAKE_PAVILION, yaw: Math.PI });
  addLotusField(world, LAKE, 420, (atX, atZ) => {
    const onWalk = Math.abs(atX - x) < width / 2 + 0.9 && atZ > LAKE_PAVILION.z;
    const beside = Math.max(Math.abs(atX - LAKE_PAVILION.x), Math.abs(atZ - LAKE_PAVILION.z));
    // Nor where somebody fishes, or in front of them where the float comes down.
    const inTheWay = LAKE_FISHING.some((spot) => {
      const [dx, dz] = [atX - spot.x, atZ - spot.z];
      const ahead = -dx * Math.sin(spot.yaw) - dz * Math.cos(spot.yaw);
      const aside = Math.abs(dx * Math.cos(spot.yaw) - dz * Math.sin(spot.yaw));
      return ahead > -4.4 && ahead < spot.cast + 1.4 && aside < 1.9;
    });
    return !onWalk && !inTheWay && beside > 3.9;
  });
  const stands = 26;
  for (let index = 0; index < stands; index += 1) {
    const angle = (index / stands) * Math.PI * 2 + (index % 3) * 0.05;
    const atX = LAKE_MIDDLE.x + Math.cos(angle) * (LAKE_MIDDLE.halfX - 0.5);
    const atZ = LAKE_MIDDLE.z + Math.sin(angle) * (LAKE_MIDDLE.halfZ - 0.5);
    if (Math.abs(atX - x) < 4 && atZ > LAKE_MIDDLE.z) continue;
    if (LAKE_DECKS.some((deck) => Math.hypot(atX - deck.x, atZ - deck.z) < 3.4)) continue;
    addReeds(world, { x: atX, z: atZ, count: 6 + (index % 3) * 2, spread: 0.7 });
  }
  LAKE_DECKS.forEach((deck, index) => {
    const { length: reach, width: across } = FISHING_DECK;
    addJetty(world, { x: deck.x, z: deck.z, length: reach, width: across });
    const seat = LAKE_FISHING[index];
    if (seat) addFishingPlace(world, { ...seat, y: JETTY_HEIGHT, seed: index, shade: deck.shade });
  });
  const onWalk = LAKE_FISHING.at(-1);
  if (onWalk) addFishingPlace(world, { ...onWalk, y: 0.28, seed: 6 });
  addSignpost(world, {
    x: x - 2.6,
    z: z + 2.6,
    yaw: FACING.south,
    arms: [
      { text: 'CÂU CÁ', towards: 'left' },
      { text: 'CÂU CÁ', towards: 'right' },
    ],
  });
  addStoneBench(world, { x: x - 4.8, z: z + 1, yaw: FACING.south });
  addTree(world, { x: x + 4.6, z: z + 1.2, scale: 1.8, solid: true });
  addArecaPalm(world, { x: 168.6, z: -27, height: 7.4 });
  addArecaPalm(world, { x: 167.8, z: -30, yaw: 2, height: 6.4 });
  addBananaPlant(world, { x: 231.6, z: -24.6, yaw: 1, scale: 1.7, solid: true });
}
