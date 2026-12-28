import type { Bounds } from '../../physics/CollisionWorld';
import type { LightSpot } from '../WorldBuilder';
import { NightLights } from '../night/NightLights';
import { OpenHouse } from '../OpenHouse';
import type { SurfaceMaterials } from '../surfaces';
import type { HouseBuilders } from './compounds';
import { NEIGHBORHOOD_HOME } from './home';
import { neighbourRoom } from './neighbourHomes';
import { NEIGHBOUR_IDS } from './neighbourPlan';
import { CLASSROOM_BOUNDS, OPEN_CLASSROOM } from '../countryside/schoolPlan';

/** How far away the furniture is still drawn, seen through the door: at home there is more of it. */
const SEEN = { home: 38, friends: 24, classroom: 40 } as const;

/** Whose house is baked by itself: a lamp burns under its eaves all night. */
export const OWN_HOUSE = 'home';

/** What the rooms are made of, apart from the walls and roofs that the sun shines on. */
interface HouseMaterials {
  readonly materials: SurfaceMaterials;
  readonly home: SurfaceMaterials;
  readonly friends: SurfaceMaterials;
}

/** Bakes the houses that one can go into: the player's, the rooms of the friends, and a class. */
export function createOpenHouses(
  open: ReadonlyMap<string, HouseBuilders>,
  { materials, home, friends }: HouseMaterials,
): {
  readonly house: OpenHouse;
  readonly neighbours: readonly OpenHouse[];
  /** What burns all night under the eaves of the player's home. */
  readonly eaves: NightLights;
  /** Those that are put out with all the others. */
  readonly lamps: readonly LightSpot[];
} {
  const partsOf = (id: string): HouseBuilders => {
    const parts = open.get(id);
    if (!parts) throw new Error(`Nobody has built the house of ${id}`);
    return parts;
  };
  const own = partsOf(OWN_HOUSE);
  const eaves = new NightLights(own.shell.lights);
  const lamps = [...own.room.lights];
  const house = new OpenHouse('open-house', {
    shell: [own.shell.build('home-shell', materials), eaves.object],
    room: own.room.build('home-room', home, { castShadow: false }),
    materials: home,
    within: NEIGHBORHOOD_HOME.room,
    seen: SEEN.home,
  });
  const roomOf = (id: string, within: Bounds, seen: number): OpenHouse => {
    const { room } = partsOf(id);
    lamps.push(...room.lights);
    return new OpenHouse(`house-${id}`, {
      shell: [],
      room: room.build(`${id}-room`, friends, { castShadow: false }),
      materials: friends,
      within,
      seen,
    });
  };
  const neighbours = [
    ...NEIGHBOUR_IDS.map((id) => roomOf(id, neighbourRoom(id), SEEN.friends)),
    // The school has large windows, and looks out over its yard.
    roomOf(OPEN_CLASSROOM, CLASSROOM_BOUNDS, SEEN.classroom),
  ];
  return { house, neighbours, eaves, lamps };
}
