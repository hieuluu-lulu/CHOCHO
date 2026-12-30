import { describe, expect, it } from 'vitest';
import { BICYCLE_CONFIG } from '../../src/data/bicycle';
import { DOG_PROFILES } from '../../src/data/dogs';
import { PLAYER_CONFIG } from '../../src/data/playerConfig';
import { Dog, type PlayerPresence } from '../../src/game/entities/Dog/Dog';
import type { DogState } from '../../src/game/entities/Dog/DogState';
import {
  COUNTRY_DOGS,
  createCountryDogs,
  HEIST_DOGS,
} from '../../src/game/world/countryside/countryDogs';
import { COUNTRY_LANDSCAPE } from '../../src/game/world/countryside/fields';
import { NEIGHBORHOOD_DOGS } from '../../src/game/world/neighborhood/neighborhoodDogs';
import { NEIGHBORHOOD_PASTIMES } from '../../src/game/world/neighborhood/neighborhoodPastimes';
import { createRandom } from '../../src/utils/createRandom';
import { createNeighborhoodNav, roam } from './neighborhoodMap';

const DT = 1 / 60;
const { world } = createNeighborhoodNav();
const placements = createCountryDogs(world);
/** The way that goes by each of them. */
const WAYS = { lu: 'west', dom: 'east', mit: 'islet-round' } as const;

/** Somebody who goes along a way at a constant speed, from so far before a spot to beyond it. */
function passing(id: keyof typeof WAYS, speed: number, riding: boolean) {
  const placement = placements.find(({ profile }) => profile.id === id);
  const index = COUNTRY_LANDSCAPE.plan.ways.findIndex((way) => way.id === WAYS[id]);
  const once = COUNTRY_LANDSCAPE.stations[index] ?? [];
  // Round the islet the way comes back to where it began: twice round is a way without an end.
  const isRound = id === 'mit';
  const stations = isRound ? [...once, ...once.slice(1)] : once;
  if (!placement?.nav) throw new Error(`No dog ${id}`);
  const { x: homeX, z: homeZ } = placement;
  let nearest = 0;
  stations.forEach(({ x, z }, at) => {
    const best = stations[nearest];
    if (!best || (isRound && at < once.length)) return;
    if (
      Math.hypot(x - homeX, z - homeZ) < Math.hypot(best.x - homeX, best.z - homeZ) ||
      (isRound && nearest === 0)
    )
      nearest = at;
  });
  const states: DogState[] = [];
  const dog = new Dog(world, placement.nav, placement, createRandom(5), (_from, to) => {
    states.push(to);
  });
  // Lengths along the way, counted from where it comes closest to the dog.
  const marks = stations.map(({ x, z }) => ({ x, z, at: 0 }));
  for (let i = 1; i < marks.length; i += 1) {
    const [a, b] = [marks[i - 1], marks[i]];
    if (a && b) b.at = a.at + Math.hypot(b.x - a.x, b.z - a.z);
  }
  const zero = marks[nearest]?.at ?? 0;
  const spotAt = (at: number) => {
    const next = Math.max(
      marks.findIndex((mark) => mark.at - zero >= at),
      1,
    );
    const [a, b] = [marks[next - 1], marks[next]];
    if (!a || !b) throw new Error('Off the way');
    const share = Math.min(Math.max((at - (a.at - zero)) / (b.at - a.at), 0), 1);
    const [x, z] = [a.x + (b.x - a.x) * share, a.z + (b.z - a.z) * share];
    return { x, y: Math.max(world.terrainHeight(x, z), 0), z };
  };
  const player: { position: { x: number; y: number; z: number } } & Omit<
    PlayerPresence,
    'position'
  > = { position: spotAt(-28), horizontalSpeed: speed, riding };
  let closest = Infinity;
  let chasedFrom = Infinity;
  for (let step = 0, at = -28; at < 60 && step < 40 / DT; step += 1, at += speed * DT) {
    if (at + 1 > (marks.at(-1)?.at ?? 0) - zero) break;
    Object.assign(player.position, spotAt(at));
    dog.update(DT, player, step % 9 === 0);
    if (dog.brain.state !== 'CHASE_PLAYER') continue;
    if (chasedFrom === Infinity) chasedFrom = at;
    closest = Math.min(closest, dog.playerDistance);
  }
  return { states: states.filter((state) => state !== 'WANDER'), closest, chasedFrom };
}

describe('the dogs by the wayside', () => {
  it('live on open ground near the way, far from each other and from the hamlet', () => {
    const { ashore } = NEIGHBORHOOD_PASTIMES.ferry?.islet ?? { ashore: { x: 0, y: 0, z: 0 } };
    const village = roam(world, PLAYER_CONFIG.stepHeight);
    const islet = roam(world, PLAYER_CONFIG.stepHeight, undefined, ashore);
    for (const { profile, x, z, nav } of placements) {
      expect(nav?.isFree(x, z), profile.id).toBe(true);
      expect(nav?.graph.waypoints.length, profile.id).toBeGreaterThan(12);
      expect(COUNTRY_LANDSCAPE.isMire(x, z), profile.id).toBe(false);
      const { spots } = profile.id === 'mit' ? islet : village;
      expect(
        spots.some((spot) => Math.hypot(spot.x - x, spot.z - z) < 1.2),
        profile.id,
      ).toBe(true);
      // The three of ông Cửu live together, right behind the hamlet: see `dogYard.test.ts`.
      if (HEIST_DOGS.some((dog) => dog.profile.id === profile.id)) continue;
      for (const other of [...NEIGHBORHOOD_DOGS, ...COUNTRY_DOGS]) {
        if (other.profile.id === profile.id) continue;
        expect(Math.hypot(other.x - x, other.z - z)).toBeGreaterThan(60);
      }
    }
  });

  it('are outrun by whoever pedals for all they are worth, and only by them', () => {
    for (const { profile } of COUNTRY_DOGS) {
      expect(profile.bicycleRunSpeed).toBeLessThan(BICYCLE_CONFIG.sprintSpeed - 0.3);
      expect(profile.bicycleRunSpeed).toBeGreaterThan(BICYCLE_CONFIG.cruiseSpeed + 1);
      expect(profile.runSpeed).toBeLessThan(PLAYER_CONFIG.sprintSpeed - 0.5);
      expect(profile.ambush?.detectionRadius ?? 0).toBeGreaterThan(profile.detectionRadius * 2);
    }
  });

  it.each(['lu', 'dom', 'mit'] as const)(
    '%s barks at a rider who comes near, and takes off behind them once they are past',
    (id) => {
      const { states, chasedFrom, closest } = passing(id, BICYCLE_CONFIG.sprintSpeed, true);
      expect(states.slice(0, 3)).toEqual(['NOTICE_PLAYER', 'BARK_REACT', 'CHASE_PLAYER']);
      // Never head on: the rider is level with the dog by then, or further.
      expect(chasedFrom).toBeGreaterThan(-2.5);
      // And whoever keeps up the pace gets away.
      expect(closest).toBeGreaterThan(1.6);
      expect(states).not.toContain('SEARCH');
    },
  );

  it('catches up with a rider in no hurry', () => {
    expect(passing('lu', BICYCLE_CONFIG.cruiseSpeed, true).closest).toBeLessThan(1.3);
  });

  it('hardly minds people on foot who keep to the way', () => {
    const { states } = passing('lu', PLAYER_CONFIG.walkSpeed, false);
    expect(states).not.toContain('CHASE_PLAYER');
  });

  it('is a trait of theirs: the dogs of the hamlet do not lie in wait', () => {
    for (const id of ['vang', 'muc', 'u', 'bong'] as const)
      expect('ambush' in DOG_PROFILES[id]).toBe(false);
  });
});
