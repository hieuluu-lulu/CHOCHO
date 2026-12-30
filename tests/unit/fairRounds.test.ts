import { describe, expect, it } from 'vitest';
import { FAIR_HOURS } from '../../src/data/fair';
import { ROUNDS } from '../../src/data/rounds';
import type { SpeakerId } from '../../src/data/story';
import { DoorWatch } from '../../src/game/systems/DoorWatch';
import { FairNight } from '../../src/game/systems/FairNight';
import { Hush } from '../../src/game/systems/Hush';
import { ProgressSystem } from '../../src/game/systems/ProgressSystem';
import { StorySystem } from '../../src/game/systems/StorySystem';
import { NEIGHBORHOOD_FAIR } from '../../src/game/world/neighborhood/fairGround';
import { createHomeRoads } from '../../src/game/world/neighborhood/homeRoads';
import { NEIGHBORHOOD_STORY } from '../../src/game/world/neighborhood/neighborhoodStory';
import { createNeighborhoodNav } from './neighborhoodMap';

const DT = 1 / 20;
/** One village for all; whoever looks for who is in the way takes one of their own. */
const VILLAGE = createNeighborhoodNav();
/** Out of everybody's way, and looking elsewhere. */
const AWAY = { x: 0, y: 0, z: -200 };
const GUESTS = NEIGHBORHOOD_STORY.fair ?? [];

/** The people of the story on a day, from some hour on; the even days have a fair. */
function villageOn(day: number, time: number, { world, nav } = VILLAGE) {
  const roads = createHomeRoads(world, nav.graph);
  const progress = new ProgressSystem();
  progress.mark('met-friends');
  progress.clock.restore({ day, time });
  const [hush, doors, night] = [new Hush(), new DoorWatch(), new FairNight()];
  hush.look(AWAY.x, AWAY.z, 0, -1);
  const story = new StorySystem(progress, NEIGHBORHOOD_STORY, {}, hush, { world, roads, doors });
  const who = (id: SpeakerId) => {
    const villager = story.villagers.find(({ placement }) => placement.id === id);
    if (!villager) throw new Error(`No ${id}`);
    return villager;
  };
  const run = (seconds: number, player = AWAY, each: () => void = () => undefined): void => {
    for (let passed = 0; passed < seconds; passed += DT) {
      const { clock } = progress;
      clock.step(DT);
      night.step({ day: clock.day, time: clock.time, engaged: false, told: null }, DT);
      story.fairTime = night.out ? night.time : null;
      hush.asleep = clock.isNight && !night.staysUp;
      story.update(DT, player);
      doors.update(DT);
      each();
    }
  };
  return { progress, hush, night, story, who, run };
}

describe('the people of the story on the evening of a fair', () => {
  it('has a place there for the two friends, out of the way of everybody else', () => {
    expect(GUESTS.map(({ id }) => id)).toEqual(['ti', 'na']);
    const { ground, watchers, huts } = NEIGHBORHOOD_FAIR;
    for (const { id, x, z } of GUESTS) {
      expect(ROUNDS[id]?.fair, id).toBeDefined();
      expect(x > ground.minX && x < ground.maxX && z > ground.minZ && z < ground.maxZ).toBe(true);
      const others = [...watchers, ...huts.map(({ foot }) => foot)];
      for (const other of others) expect(Math.hypot(other.x - x, other.z - z)).toBeGreaterThan(0.8);
    }
  });

  it('goes home first, and out to it on foot; when it is over all are home before it dawns', () => {
    const { who, story, run } = villageOn(2, 590);
    const seen = new Map(GUESTS.map(({ id }) => [id, { leap: 0, ate: false }]));
    const before = new Map<SpeakerId, { x: number; z: number }>();
    const watch = (): void => {
      for (const { id } of GUESTS) {
        const { placement, atHome, indoors, walking } = who(id);
        const [last, theirs] = [before.get(id), seen.get(id)];
        if (theirs && (atHome || indoors)) theirs.ate = true;
        if (theirs && last && walking)
          theirs.leap = Math.max(
            theirs.leap,
            Math.hypot(placement.x - last.x, placement.z - last.z),
          );
        before.set(id, { x: placement.x, z: placement.z });
      }
    };
    run(FAIR_HOURS.parade[0] + 8 - 590, AWAY, watch);
    for (const { id, x, z } of GUESTS) {
      expect(seen.get(id)?.ate, id).toBe(true);
      expect(who(id).placement, id).toMatchObject({ x, z });
      expect([who(id).atFair, who(id).walking]).toEqual([true, false]);
      expect(story.hasLeft(id)).toBe(true);
    }
    expect(who('bac-tu').atFair).toBe(false);
    run(FAIR_HOURS.over - FAIR_HOURS.parade[0] - 10, AWAY, watch);
    for (const { id } of GUESTS) {
      const { atHome, indoors, atFair, walking } = who(id);
      expect([atHome || indoors, atFair, walking], id).toEqual([true, false, false]);
      expect(seen.get(id)?.leap, id).toBeLessThan((ROUNDS[id]?.pace ?? 0) * DT + 0.02);
    }
  });

  it('is an evening at home as always if there is none', () => {
    const { who, story, run } = villageOn(3, 640);
    run(120);
    expect([who('ti').atFair, who('ti').atHome]).toEqual([false, true]);
    run(20);
    expect(story.isAsleep('ti')).toBe(true);
  });

  it('has them there already for whoever comes in the middle of it', () => {
    const { who, run } = villageOn(2, 800);
    run(DT);
    for (const { id, x, z } of GUESTS) expect(who(id).placement, id).toMatchObject({ x, z });
  });

  it('is what they speak of first, and then of whatever else there is', () => {
    const { progress, story, run } = villageOn(2, 800);
    progress.mark('page-found');
    run(DT);
    const hear = (id: SpeakerId): string[] => {
      const said: string[] = [];
      expect(story.talkTo(id)).toBe(true);
      for (let line = 0; line < 20 && story.dialogue; line += 1) {
        said.push(story.dialogue.line);
        story.advance();
      }
      run(3);
      return said;
    };
    expect(hear('na').slice(0, 2)).toEqual(['fair-na-1', 'page-back-1']);
    expect(hear('ti')).toEqual(['fair-ti-1']);
  });

  it('ends for them when the story wants them elsewhere: they walk there by way of home', () => {
    const { progress, story, who, run } = villageOn(2, 800);
    run(1);
    progress.mark('last-page-missing');
    expect(story.restless).toBe(true);
    run(2);
    expect(who('ti').walking).toBe(true);
    const near = who('ti').placement;
    expect(Math.hypot(near.x + 47.2, near.z - 19.5)).toBeLessThan(6);
    run(150);
    expect(who('ti').isHome).toBe(true);
  });

  it('is in nobody’s way once they have left their place there', () => {
    const village = createNeighborhoodNav();
    const { who, run } = villageOn(2, 800, village);
    const { x, z } = GUESTS[0] ?? { x: 0, z: 0 };
    const isFree = (): boolean => village.world.isCircleFree(x, z, 0.1, 0.4, 1.2);
    run(DT);
    expect(isFree()).toBe(false);
    run(FAIR_HOURS.leaves[0] + 20 - 800);
    expect(who('ti').walking).toBe(true);
    expect(isFree()).toBe(true);
  });
});
