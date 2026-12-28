// @vitest-environment jsdom
import { describe, expect, it } from 'vitest';
import { FIRST_KID, KID_COUNT } from '../../shared/hideAndSeek';
import { GUISE_COUNT } from '../../shared/village';
import { GUISES, HIDE_CONFIG as CONFIG, HIDE_KIDS, kidName } from '../../src/data/hiding';
import { PLAYER_CONFIG } from '../../src/data/playerConfig';
import { HidePaths } from '../../src/game/pastimes/hiding/HidePaths';
import { chooseHideouts } from '../../src/game/pastimes/hiding/KidTeam';
import type { Spot } from '../../src/game/navigation/Spot';
import { NEIGHBORHOOD_FOLK } from '../../src/game/world/neighborhood/neighborhoodFolk';
import { MARKET_HIDING as place } from '../../src/game/world/neighborhood/marketHiding';
import { NEIGHBORHOOD_PASTIMES } from '../../src/game/world/neighborhood/neighborhoodPastimes';
import { createNeighborhoodNav } from './neighborhoodMap';

const { world } = createNeighborhoodNav();
const people = NEIGHBORHOOD_FOLK.flatMap((group) => group.people);
const nearest = ({ x, z }: Spot): number =>
  Math.min(...people.map((one) => Math.hypot(one.x - x, one.z - z)));

describe('where trốn tìm is played', () => {
  it('has free ground wherever somebody is to stand, clear of everybody of the market', () => {
    expect(NEIGHBORHOOD_PASTIMES.hiding).toBe(place);
    const { counting, meeting, kids, hideouts, lookouts, bounds } = place;
    expect(kids).toHaveLength(KID_COUNT);
    expect(hideouts.length).toBeGreaterThan(KID_COUNT * 2);
    for (const [name, spots] of Object.entries({
      counting: [counting],
      ...{ meeting: [meeting], kids, hideouts, lookouts },
    }))
      spots.forEach((spot, index) => {
        const label = `${name} ${String(index)}`;
        const { x, z } = spot;
        expect(world.isCircleFree(x, z, PLAYER_CONFIG.radius, 0.05, 1.5), label).toBe(true);
        expect(nearest(spot), label).toBeGreaterThan(0.55);
        expect(x > bounds.minX && x < bounds.maxX, label).toBe(true);
        expect(z > bounds.minZ && z < bounds.maxZ, label).toBe(true);
      });
  });

  it('hides the children among people, and no two of them side by side', () => {
    place.hideouts.forEach((spot, index) => {
      expect(nearest(spot), String(index)).toBeLessThan(CONFIG.doubt.company);
      for (const other of place.hideouts.slice(index + 1))
        expect(Math.hypot(spot.x - other.x, spot.z - other.z)).toBeGreaterThan(1.2);
    });
  });

  it('has a way from the arch to every hideout and every place to look about from', () => {
    const paths = new HidePaths(world, place.bounds, place.meeting);
    const starts = [place.counting, ...place.kids];
    for (const start of starts)
      for (const goal of [...place.hideouts, ...place.lookouts, place.counting]) {
        const way = paths.lead(start, goal);
        expect(way.at(-1)).toBe(goal);
        let [here, length] = [start as Spot, 0];
        for (const corner of way) {
          const label = `${JSON.stringify(here)} – ${JSON.stringify(corner)}`;
          const clear = world.isSegmentClear(here.x, here.z, corner.x, corner.z, 0.15, 0.4, 1.2);
          expect(clear, label).toBe(true);
          length += Math.hypot(corner.x - here.x, corner.z - here.z);
          here = corner;
        }
        const straight = Math.hypot(goal.x - start.x, goal.z - start.z);
        expect(length).toBeLessThan(straight * 1.7 + 4);
      }
  });
});

describe('the guises', () => {
  it('are as many as friends can be told of, none of them somebody of the market', () => {
    expect(GUISES).toHaveLength(GUISE_COUNT);
    const seeds = new Set([...people.map(({ seed }) => seed), ...HIDE_KIDS.map((kid) => kid.seed)]);
    for (const { seed } of GUISES) expect(seeds.has(seed), String(seed)).toBe(false);
    expect(new Set(GUISES.map(({ seed }) => seed)).size).toBe(GUISES.length);
  });

  it('are dealt out the same in every window, and to nobody twice', () => {
    expect(HIDE_KIDS).toHaveLength(KID_COUNT);
    expect(kidName(FIRST_KID)).toBe('Bin');
    const rounds = new Set<string>();
    for (let seed = 0; seed < 40; seed += 1) {
      const dealt = chooseHideouts(place, seed);
      expect(chooseHideouts(place, seed)).toEqual(dealt);
      expect(new Set(dealt.map(({ stand }) => stand)).size).toBe(KID_COUNT);
      expect(new Set(dealt.map(({ guise }) => guise)).size).toBe(KID_COUNT);
      for (const { guise } of dealt) expect(GUISES[guise - 1]).toBeDefined();
      rounds.add(JSON.stringify(dealt));
    }
    expect(rounds.size).toBeGreaterThan(35);
  });
});
