import type { LightSpot } from '../WorldBuilder';
import { NightLights } from '../night/NightLights';
import { OpenHouse } from '../OpenHouse';
import type { SurfaceMaterials } from '../surfaces';
import type { HouseBuilders } from './compounds';
import { NEIGHBORHOOD_HOME } from './home';
import { neighbourRoom } from './neighbourHomes';
import { NEIGHBOUR_IDS } from './neighbourPlan';

/** How far away the furniture is still drawn, seen through the door: at home there is more of it. */
const SEEN = { home: 38, friends: 24 } as const;

/** Whose house is baked by itself: a lamp burns under its eaves all night. */
export const OWN_HOUSE = 'home';

/** What the rooms are made of, apart from the walls and roofs that the sun shines on. */
interface HouseMaterials {
  readonly materials: SurfaceMaterials;
  readonly home: SurfaceMaterials;
  readonly friends: SurfaceMaterials;
}

/** Bakes the houses that one can go into: the player's, and the rooms of the friends. */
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
  const neighbours = NEIGHBOUR_IDS.map((id) => {
    const { room } = partsOf(id);
    lamps.push(...room.lights);
    return new OpenHouse(`house-${id}`, {
      shell: [],
      room: room.build(`${id}-room`, friends, { castShadow: false }),
      materials: friends,
      within: neighbourRoom(id),
      seen: SEEN.friends,
    });
  });
  return { house, neighbours, eaves, lamps };
}
