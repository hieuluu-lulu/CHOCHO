import type { Visitor } from '../../src/game/entities/Fauna/AnimalBody';
import { VILLAGER_SOLID } from '../../src/game/entities/Villager/Villager';
import { CollisionWorld } from '../../src/game/physics/CollisionWorld';
import type { Solid } from '../../src/game/physics/Solid';
import type { FolkSystem } from '../../src/game/systems/FolkSystem';
import type { Passerby } from '../../src/game/systems/Passerby';
import { COUNTRY_LANDSCAPE } from '../../src/game/world/countryside/fields';
import { NEIGHBORHOOD_BOUNDS } from '../../src/game/world/neighborhood/layout';
import { createNeighborhoodNav } from './neighborhoodMap';

const DT = 1 / 60;
const RIDE = 5.6;
/** The bell rings again after so many seconds, for as long as somebody might be in the way. */
const AGAIN = 1.2;
/** Closer than this the wheel has hit somebody. */
export const HIT = 0.55;
const CURB = 0.33;
const TALL = 1.6;
const SLIM = 0.16;
/** A bicycle goes over what is no higher than this. */
const EDGE = 0.42;
const WHEEL = 0.32;

/** Whoever stands in the open in the story is among the solids of the village from the start. */
const isVillager = (solid: Solid): boolean =>
  solid.kind === 'cylinder' &&
  solid.radius === VILLAGER_SOLID.radius &&
  Math.abs(solid.maxY - solid.minY - VILLAGER_SOLID.height) < 1e-6;

/** The village with nobody in it. */
export function emptyVillage(): CollisionWorld {
  const solids = createNeighborhoodNav().solids.filter((solid) => !isVillager(solid));
  return new CollisionWorld(solids, NEIGHBORHOOD_BOUNDS, COUNTRY_LANDSCAPE);
}

export interface Ride {
  /** From how many sides a bicycle gets to them at all, and from how many it hit them. */
  readonly ways: number;
  readonly hits: number;
  /** How far aside they went at most. */
  readonly aside: number;
  /** Where they ended up inside something. */
  readonly stuck: readonly string[];
}

/**
 * Rides at somebody from every side from which there is a way to them, with or without the bell.
 * `step` moves everybody by one step; those who have joined `folk` hear the bell.
 */
export function rideAt(
  empty: CollisionWorld,
  folk: FolkSystem,
  person: Passerby,
  step: (dt: number, rider: Visitor) => void,
  rings = true,
  sides = 8,
): Ride {
  let [ways, hits, most] = [0, 0, 0];
  const stuck: string[] = [];
  const far: Visitor = { x: 0, z: -400, facing: 0, speed: 0, riding: true };
  const move = (rider: Visitor): void => {
    step(DT, rider);
    folk.update(DT, rider);
  };
  for (let side = 0; side < sides; side += 1) {
    const facing = (side / sides) * Math.PI * 2;
    const [aheadX, aheadZ] = [-Math.sin(facing), -Math.cos(facing)];
    const [toX, toZ] = [person.x, person.z];
    const from = runUp(empty, person, aheadX, aheadZ);
    if (from < 4) continue;
    ways += 1;
    let [closest, since] = [Infinity, AGAIN];
    for (let left = from; left > -2; left -= RIDE * DT) {
      const [x, z] = [toX - aheadX * left, toZ - aheadZ * left];
      since += DT;
      if (rings && since > AGAIN) {
        since = 0;
        folk.ring();
      }
      move({ x, z, facing, speed: RIDE, riding: true });
      closest = Math.min(closest, Math.hypot(person.x - x, person.z - z));
      most = Math.max(most, Math.hypot(person.aside.x, person.aside.z));
      const { x: atX, y, z: atZ } = person;
      const out = Math.hypot(person.aside.x, person.aside.z) > 0.6;
      if (out && !empty.isCircleFree(atX, atZ, SLIM, y + CURB, y + TALL))
        stuck.push(`${atX.toFixed(1)}, ${atZ.toFixed(1)}`);
    }
    if (closest < HIT) hits += 1;
    for (let time = 0; time < 6 && person.aside.active; time += DT) move(far);
    if (person.aside.active) stuck.push('never came back');
  }
  return { ways, hits, aside: most, stuck };
}

/** From how far a bicycle comes straight at somebody, at most eight meters. */
function runUp(empty: CollisionWorld, { x, y, z }: Passerby, dx: number, dz: number): number {
  let floor = y;
  for (let away = 0.5; away <= 8; away += 0.1) {
    const [atX, atZ] = [x - dx * away, z - dz * away];
    const next = empty.groundHeight(atX, atZ, 0.2, floor + EDGE);
    const free = empty.isCircleFree(atX, atZ, WHEEL, next + EDGE, next + TALL);
    if (!free || Math.abs(next - floor) > EDGE) return away - 0.1;
    floor = next;
  }
  return 8;
}
