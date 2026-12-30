import type { Bounds } from '../../physics/CollisionWorld';
import type { LightSpot } from '../WorldBuilder';
import { OpenHouse } from '../OpenHouse';
import type { SurfaceMaterials } from '../surfaces';
import type { HouseBuilders } from './compounds';
import { neighbourRoom } from './neighbourHomes';
import { NEIGHBOUR_IDS } from './neighbourPlan';
import { CLASSROOM_BOUNDS, OPEN_CLASSROOM } from '../countryside/schoolPlan';

/** How far away the furniture is still drawn, seen through the door. */
const SEEN = { friends: 24, classroom: 40 } as const;

/** Whose house is baked by itself: a lamp burns under its eaves all night. */
export const OWN_HOUSE = 'home';

/**
 * Bakes the rooms that one can go into and in which nobody of the players lives: those of the
 * people of the story, and a class. `materials` is what they are made of, and nothing else is.
 */
export function createOpenHouses(
  open: ReadonlyMap<string, HouseBuilders>,
  materials: SurfaceMaterials,
): {
  readonly neighbours: readonly OpenHouse[];
  /** Those that are put out with all the others. */
  readonly lamps: readonly LightSpot[];
} {
  const lamps: LightSpot[] = [];
  const roomOf = (id: string, within: Bounds, seen: number): OpenHouse => {
    const { room } = partsOf(open, id);
    lamps.push(...room.lights);
    return new OpenHouse(`house-${id}`, {
      shell: [],
      room: room.build(`${id}-room`, materials, { castShadow: false }),
      materials,
      within,
      seen,
    });
  };
  const neighbours = [
    ...NEIGHBOUR_IDS.map((id) => roomOf(id, neighbourRoom(id), SEEN.friends)),
    // The school has large windows, and looks out over its yard.
    roomOf(OPEN_CLASSROOM, CLASSROOM_BOUNDS, SEEN.classroom),
  ];
  return { neighbours, lamps };
}

/** What has been built of somebody's house. */
export function partsOf(open: ReadonlyMap<string, HouseBuilders>, id: string): HouseBuilders {
  const parts = open.get(id);
  if (!parts) throw new Error(`Nobody has built the house of ${id}`);
  return parts;
}
