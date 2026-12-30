// @vitest-environment jsdom
import { describe, expect, it } from 'vitest';
import { FIRST_PULLER, PULLER_COUNT, type TugPlayer } from '../../shared/tugOfWar';
import { FIRST_RAIDER, GRANNY, RAIDER_COUNT, RIPE_COUNT } from '../../shared/gardenRaid';
import { HELPER_COUNT, PAIR_COUNT } from '../../shared/sandalHeist';
import { PLAYER_CONFIG } from '../../src/data/playerConfig';
import { RAID_CONFIG, RAID_KIDS, villagerName } from '../../src/data/raid';
import { HEIST_KIDS, HEIST_VICTIMS } from '../../src/data/heist';
import { HIDE_KIDS } from '../../src/data/hiding';
import { CALLERS, HELMSMEN, ROWERS } from '../../src/data/race';
import { pullerName, TUG_CONFIG, TUG_DRUMMER, TUG_KIDS } from '../../src/data/tug';
import { viMenu } from '../../src/ui/strings/viMenu';
import { viStory } from '../../src/ui/strings/viStory';
import type { Spot } from '../../src/game/navigation/Spot';
import { WalkPaths } from '../../src/game/pastimes/group/WalkPaths';
import { isInside } from '../../src/game/pastimes/raid/RaidCrew';
import { placeOnRope } from '../../src/game/pastimes/tug/TugPlace';
import { HEIST_PLACE as dogYard } from '../../src/game/world/countryside/dogYardLayout';
import { GARDEN_RAID as garden } from '../../src/game/world/countryside/gardenRaid';
import { NEIGHBORHOOD_FOLK } from '../../src/game/world/neighborhood/neighborhoodFolk';
import { NEIGHBORHOOD_PASTIMES } from '../../src/game/world/neighborhood/neighborhoodPastimes';
import { TUG_GROUND as yard } from '../../src/game/world/neighborhood/tugGround';
import { createNeighborhoodNav } from './neighborhoodMap';

const { world } = createNeighborhoodNav();
const people = NEIGHBORHOOD_FOLK.flatMap((group) => group.people);
const seeds = new Set(people.map(({ seed }) => seed));
const nearest = ({ x, z }: Spot): number =>
  Math.min(...people.map((one) => Math.hypot(one.x - x, one.z - z)));
/** Whether somebody could stand there: on the ground or on a bed, with nothing in their way. */
const isFree = ({ x, z }: Spot): boolean =>
  world.isCircleFree(x, z, PLAYER_CONFIG.radius, 0.2, 1.3);

function expectWay(paths: WalkPaths, from: Spot, to: Spot): void {
  let here = from;
  for (const corner of paths.lead(from, to)) {
    const label = `${JSON.stringify(here)} – ${JSON.stringify(corner)}`;
    const clear = world.isSegmentClear(here.x, here.z, corner.x, corner.z, 0.15, 0.4, 1.2);
    expect(clear, label).toBe(true);
    here = corner;
  }
  expect(Math.hypot(here.x - to.x, here.z - to.z)).toBeLessThan(0.01);
}

describe('the children of the games', () => {
  it('are called by names that nobody else in the village has', () => {
    const crews = [...ROWERS, ...CALLERS, ...HELMSMEN];
    const heist = [...HEIST_KIDS, ...HEIST_VICTIMS];
    const players = [...HIDE_KIDS, ...RAID_KIDS, ...TUG_KIDS, TUG_DRUMMER, ...crews, ...heist];
    const kids = players.map(({ name }) => name);
    for (const { seed } of [...crews, ...heist]) expect(seeds.has(seed)).toBe(false);
    const others: string[] = [...Object.values(viStory.speakers), ...viMenu.name.ideas];
    expect(new Set(kids).size).toBe(kids.length);
    expect(kids.filter((name) => others.includes(name))).toEqual([]);
  });
});

describe('the garden of bà Tám', () => {
  it('has something ripe wherever the game says so, each with room to stand before it', () => {
    expect(NEIGHBORHOOD_PASTIMES.raid).toBe(garden);
    const { ripe } = garden;
    expect(ripe).toHaveLength(RIPE_COUNT);
    ripe.forEach((spot, index) => {
      const label = `ripe ${String(index)}`;
      expect(isInside(garden.garden, spot), label).toBe(true);
      expect(isFree(spot.stand), label).toBe(true);
      expect(nearest(spot.stand), label).toBeGreaterThan(0.6);
      // Whoever stands there can reach it.
      const away = Math.hypot(spot.x - spot.stand.x, spot.z - spot.stand.z);
      expect(away, label).toBeLessThan(RAID_CONFIG.reach);
      for (const other of ripe.slice(index + 1))
        expect(Math.hypot(spot.x - other.x, spot.z - other.z), label).toBeGreaterThan(0.9);
    });
  });

  it('has its basket out on the road, where nobody is caught, and a bed for whoever watches', () => {
    const { basket, meeting, kids, lookouts, bench } = garden;
    expect(isInside(garden.garden, basket)).toBe(false);
    expect(isInside(garden.garden, meeting)).toBe(false);
    expect(isInside(garden.garden, bench.granny)).toBe(true);
    expect(kids).toHaveLength(RAIDER_COUNT);
    for (const [name, spots] of Object.entries({ basket: [basket], meeting: [meeting], kids }))
      for (const spot of spots) expect(isFree(spot), `${name} ${JSON.stringify(spot)}`).toBe(true);
    for (const spot of lookouts) expect(isFree(spot), JSON.stringify(spot)).toBe(true);
    // There is a way past the basket for whoever comes from the children, or goes to them.
    for (const [from, to] of [
      [meeting, garden.kids[0]],
      [meeting, { x: -33.2, z: 1 }],
    ] as const)
      expectWay(new WalkPaths(world, garden.ground, meeting, 'raid'), from, to ?? meeting);
    // On the edge of the bed, with nothing but the bed below them.
    for (const { x, z } of [bench.granny, bench.guard])
      expect(world.isCircleFree(x, z, 0.2, bench.height + 0.05, 1.5), 'the bed').toBe(true);
  });

  it('has a way from the road to everything ripe, and for bà Tám from her bed to every lookout', () => {
    const paths = new WalkPaths(world, garden.ground, garden.meeting, 'raid');
    for (const { stand } of garden.ripe) expectWay(paths, garden.kids[0] ?? garden.meeting, stand);
    for (const lookout of garden.lookouts) expectWay(paths, garden.bench.granny, lookout);
    expectWay(paths, garden.meeting, garden.bench.guard);
  });

  it('is raided by children who are nobody else', () => {
    expect(RAID_KIDS).toHaveLength(RAIDER_COUNT);
    expect(villagerName(FIRST_RAIDER)).toBe('Sún');
    expect(villagerName(GRANNY)).toBe('Bà Tám');
    for (const { seed } of [...RAID_KIDS, ...TUG_KIDS]) expect(seeds.has(seed)).toBe(false);
    const names = [...RAID_KIDS, ...TUG_KIDS].map(({ name }) => name);
    expect(new Set(names).size).toBe(names.length);
  });
});

describe('the house of ông Cửu', () => {
  it('has a way for the children to everything that they do there', () => {
    expect(NEIGHBORHOOD_PASTIMES.heist).toBe(dogYard);
    const { heap, hole, basket, meeting, lure, kids, victims } = dogYard;
    expect([heap.length, kids.length, victims.length]).toEqual([
      ...[PAIR_COUNT, HELPER_COUNT, HEIST_VICTIMS.length],
    ]);
    const paths = new WalkPaths(world, dogYard.ground, meeting, 'heist');
    for (const kid of kids) {
      expect(isFree(kid), JSON.stringify(kid)).toBe(true);
      for (const to of [lure, basket, hole.outside]) expectWay(paths, kid, to);
    }
    // The sandals lie far enough from the hole for somebody to be heard on the way.
    for (const pair of heap) {
      expectWay(paths, hole.inside, pair);
      expect(Math.hypot(pair.x - hole.inside.x, pair.z - hole.inside.z)).toBeGreaterThan(1.4);
    }
  });
});

describe('the ground for kéo co', () => {
  const side = (which: 0 | 1, count: number): TugPlayer[] =>
    Array.from({ length: count }, (_, index) => ({
      ...{ who: which * 20 + index, role: 'pulls' as const, side: which, points: 0 },
    }));

  it('has room for the rope, however far it is pulled, and for two whole sides', () => {
    expect(NEIGHBORHOOD_PASTIMES.tug).toBe(yard);
    for (const count of [3, 8]) {
      const players = [...side(0, count), ...side(1, count)];
      for (const rope of [-2.4, 0, 2.4])
        for (const { who, side: which } of players) {
          const place = placeOnRope(yard, players, who, rope);
          if (!place) throw new Error('Nobody there');
          expect(isFree(place), `${String(who)} at ${String(rope)}`).toBe(true);
          expect(nearest(place)).toBeGreaterThan(0.6);
          // Everybody on their own side of the middle, looking at the others.
          expect(Math.sign(place.x - rope - yard.middle.x)).toBe(which === 0 ? -1 : 1);
          expect(Math.sign(-Math.sin(place.yaw))).toBe(which === 0 ? 1 : -1);
        }
    }
    expect(placeOnRope(yard, side(0, 2), 77, 0)).toBeNull();
  });

  it('has a way from where the children stand about to the rope', () => {
    expect(yard.kids).toHaveLength(PULLER_COUNT);
    expect(TUG_KIDS).toHaveLength(PULLER_COUNT);
    expect(pullerName(FIRST_PULLER)).toBe('Dừa');
    const paths = new WalkPaths(world, yard.ground, yard.meeting, 'tug');
    const { first, apart } = TUG_CONFIG;
    for (const kid of [...yard.kids, yard.meeting]) {
      expect(isFree(kid), JSON.stringify(kid)).toBe(true);
      for (const out of [-first - apart * 2, first + apart * 2])
        expectWay(paths, kid, { x: yard.middle.x + out, z: yard.middle.z });
    }
    expect(isFree(yard.drummer)).toBe(true);
    expect(isFree(yard.drum)).toBe(true);
  });
});
