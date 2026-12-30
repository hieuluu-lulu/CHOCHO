import type { VillagerBodies } from '../../entities/Villager/VillagerBodies';
import { FRIEND_LOTS } from '../countryside/friendsLaneLayout';
import { LivedInHouse } from '../LivedInHouse';
import { NightLights } from '../night/NightLights';
import { OpenHouse } from '../OpenHouse';
import type { SurfaceMaterials } from '../surfaces';
import type { LightSpot } from '../WorldBuilder';
import type { HouseBuilders } from './compounds';
import { HOME_PLANS } from './homePlans';
import { shareRoom, shareShutters, type HomeFittings } from './friendsRooms';

/** How far away the furniture is still drawn, seen through the door; at home there is more of it. */
const SEEN = { home: 38, friends: 21 } as const;

/** Behind whose fence along the lane of the friends a spot lies, by their place; 0 for nobody's. */
export function lotAt(x: number, z: number): number {
  const { count, front, south, width } = FRIEND_LOTS;
  const lot = Math.floor((south - z) / width) + 1;
  return x > front && x < front + 18 && lot >= 1 && lot <= count ? lot : 0;
}

export interface HomesteadSources {
  /** The house by the gate: its walls and its rooms. */
  readonly own: HouseBuilders;
  readonly fittings: readonly HomeFittings[];
  /** The lamps of the houses along the lane, as those of the hamlet have been gathered. */
  readonly lamps: readonly LightSpot[];
  readonly bodies: VillagerBodies;
  readonly materials: SurfaceMaterials;
  /** What a room is made of: each has its own, since a lamp lights it. */
  readonly indoors: () => SurfaceMaterials;
}

/** Puts up every house that a player can live in; until friends come only the one by the gate is. */
export function createHomesteads(sources: HomesteadSources): readonly LivedInHouse[] {
  const { own, fittings, lamps, bodies, materials, indoors } = sources;
  const [rooms, shutters] = [shareRoom(materials), shareShutters(materials)];
  return HOME_PLANS.flatMap((plan, index) => {
    const fitted = fittings[index];
    const body = fitted?.mother ?? bodies.at('mother');
    if (!fitted || !body) return [];
    const { compound, lock } = fitted;
    const inside = indoors();
    const isOwn = index === 0;
    const house = new OpenHouse(`house-${plan.id}`, {
      shell: isOwn ? [own.shell.build('home-shell', materials)] : [],
      room: isOwn
        ? own.room.build('home-room', inside, { castShadow: false })
        : rooms.at(compound, inside),
      materials: inside,
      within: plan.places.room,
      seen: isOwn ? SEEN.home : SEEN.friends,
    });
    const lights = new NightLights(
      isOwn
        ? [...own.shell.lights, ...own.room.lights]
        : [...lamps.filter(({ x, z }) => lotAt(x, z) === index), ...fitted.lights],
    );
    const shut = shutters.at(compound, materials);
    return [
      new LivedInHouse(plan, { house, lights, shut, lock, body }, isOwn ? 'player' : 'nobody'),
    ];
  });
}
