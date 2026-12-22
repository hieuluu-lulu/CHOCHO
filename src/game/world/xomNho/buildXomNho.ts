import { Group } from 'three';
import {
  ALLEYS,
  COURTYARD,
  DEFAULT_SPAWN,
  PASSAGE,
  ROUTE_NODES,
  VACANT_LOT,
  XOM_NHO_BOUNDS,
} from '../../../data/xomNho';
import type { SignRegions } from '../../assets/signAtlas';
import type { SpawnPoint } from '../../entities/Player/PlayerController';
import type { Meadow } from '../createVegetation';
import { GateLanterns } from '../kit/villageGate';
import { LevelBuilder, type Level } from '../Level';
import type { SurfaceMaterials } from '../surfaces';
import { buildBlocks } from './blocks';
import { buildEntrance } from './entrance';
import { buildCourtyard, buildVacantLot } from './openSpaces';
import { buildPerimeter } from './perimeter';
import { buildStreets } from './streets';

/** Weeds grow thick on the empty plot and in gardens, and along the edges of everything paved. */
const MEADOWS: readonly Meadow[] = [
  { ...VACANT_LOT, density: 1.5 },
  { minX: -18, maxX: -12, minZ: -27, maxZ: -23, density: 1.2 },
  { minX: 12, maxX: 18, minZ: -27.5, maxZ: -24, density: 1.2 },
  ...[...Object.values(ALLEYS), COURTYARD, PASSAGE].map((paved) => ({
    ...paved,
    density: 0.9,
    edgesOnly: true,
  })),
];

/**
 * Builds Xóm Nhỏ: the forecourt and village gate, three alleys joined at both ends, two blocks of
 * houses with a cut through each, the empty plot and the shared courtyard.
 */
export function buildXomNho(
  materials: SurfaceMaterials,
  signs: SignRegions,
  random: () => number,
): Level {
  const level = new LevelBuilder();
  const context = { level, signs, random };
  buildStreets(context);
  buildEntrance(context);
  buildBlocks(context);
  buildVacantLot(context);
  buildCourtyard(context);
  buildPerimeter(context);

  const { object: chunks, solids } = level.build(materials);
  const lanterns = new GateLanterns(materials.plain);
  const object = new Group();
  object.name = 'xom-nho';
  object.add(chunks, lanterns.object);

  // Every junction doubles as a place to start from, looking north into the neighborhood.
  const spawns: Record<string, SpawnPoint> = {};
  for (const [id, { x, z }] of Object.entries(ROUTE_NODES)) spawns[id] = { x, y: 0, z, yaw: 0 };

  return {
    object,
    solids,
    bounds: XOM_NHO_BOUNDS,
    spawns,
    defaultSpawn: DEFAULT_SPAWN,
    meadows: MEADOWS,
    pose: (time) => {
      lanterns.pose(time);
    },
  };
}
