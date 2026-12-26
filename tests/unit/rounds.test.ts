import { describe, expect, it } from 'vitest';
import { DAY_BEGINS, DAY_LENGTH } from '../../src/data/day';
import { isHomeTime, ROUNDS, sinceSettingOff } from '../../src/data/rounds';
import { SPEAKER_IDS, STORY_CONFIG, type SpeakerId } from '../../src/data/story';
import { DoorWatch } from '../../src/game/systems/DoorWatch';
import { Hush } from '../../src/game/systems/Hush';
import { ProgressSystem } from '../../src/game/systems/ProgressSystem';
import { StorySystem } from '../../src/game/systems/StorySystem';
import { createHomeRoads } from '../../src/game/world/neighborhood/homeRoads';
import { NEIGHBORHOOD_STORY } from '../../src/game/world/neighborhood/neighborhoodStory';
import { createNeighborhoodNav } from './neighborhoodMap';

const DT = 1 / 20;
const { world, nav } = createNeighborhoodNav();
const roads = createHomeRoads(world, nav.graph);
/** Out of everybody's way, and looking elsewhere. */
const AWAY = { x: 0, y: 0, z: -200 };
const COMMUTERS = SPEAKER_IDS.filter((id) => ROUNDS[id] !== undefined);

/** The village at a time of the day, for a player who has met the two friends already. */
function villageAt(time: number, ...flags: Parameters<ProgressSystem['mark']>[0][]) {
  const progress = new ProgressSystem();
  for (const flag of ['met-friends', ...flags] as const) progress.mark(flag);
  progress.clock.restore({ day: 1, time });
  const [hush, doors] = [new Hush(), new DoorWatch()];
  hush.look(AWAY.x, AWAY.z, 0, -1);
  const story = new StorySystem(progress, NEIGHBORHOOD_STORY, {}, hush, { world, roads, doors });
  const who = (id: SpeakerId) => {
    const villager = story.villagers.find(({ placement }) => placement.id === id);
    if (!villager) throw new Error(`No ${id}`);
    return villager;
  };
  const postOf = (id: SpeakerId) => {
    const post = NEIGHBORHOOD_STORY.villagers.find((placement) => placement.id === id);
    if (!post) throw new Error(`No post of ${id}`);
    return post;
  };
  /** Lets time pass until something is so; returns how many seconds that took. */
  const until = (what: () => boolean, most: number, player = AWAY): number => {
    let passed = 0;
    for (; passed < most && !what(); passed += DT) {
      progress.clock.step(DT);
      hush.asleep = progress.clock.isNight;
      story.update(DT, player);
      doors.update(DT);
    }
    return passed;
  };
  const run = (seconds: number, player = AWAY): void => void until(() => false, seconds, player);
  return { progress, hush, doors, story, who, postOf, until, run };
}

describe('when everybody is at home', () => {
  it('is at lunch for the two friends, unless they have something to tell, and in the evening', () => {
    const { ti, na } = ROUNDS;
    if (!ti || !na) throw new Error('No rounds');
    expect(ti.lunch && na.lunch).toBeTruthy();
    for (const round of [ti, na]) {
      const [noon = 0] = round.lunch ?? [];
      expect(isHomeTime(round, noon + 1, true)).toBe(true);
      expect(isHomeTime(round, noon + 1, false)).toBe(false);
      expect(isHomeTime(round, round.evening[0] + 1, false)).toBe(true);
      expect(sinceSettingOff(round, noon + 9)).toBe(9);
      expect(sinceSettingOff(round, round.evening[0] + 9)).toBe(9);
    }
  });

  it('is by turns, all of them between the first dusk and the night, and never by day', () => {
    const leaves = COMMUTERS.map((id) => ROUNDS[id]?.evening[0] ?? 0);
    expect(new Set(leaves).size).toBe(leaves.length);
    expect(Math.min(...leaves)).toBeGreaterThan(DAY_BEGINS.evening);
    expect(Math.max(...leaves)).toBeLessThan(DAY_BEGINS.night - 20);
    // Everybody but the player's mother has somewhere to come home from.
    expect(SPEAKER_IDS.filter((id) => ROUNDS[id] === undefined)).toEqual(['mother']);
  });
});

describe('the way home of the people of the story', () => {
  it('is walked to the end, by the door, before everybody goes to bed', () => {
    const { story, doors, who, until } = villageAt(DAY_BEGINS.evening);
    const paths = new Map(COMMUTERS.map((id) => [id, { steps: 0, leap: 0 }]));
    const before = new Map<SpeakerId, { x: number; z: number }>();
    const opened = new Set<string>();
    until(
      () => {
        for (const id of COMMUTERS) {
          const { placement, walking } = who(id);
          const last = before.get(id);
          const path = paths.get(id);
          if (walking && last && path) {
            path.steps += 1;
            path.leap = Math.max(path.leap, Math.hypot(placement.x - last.x, placement.z - last.z));
            expect(world.isMire({ x: placement.x, y: placement.y ?? 0, z: placement.z })).toBe(
              false,
            );
          }
          before.set(id, { x: placement.x, z: placement.z });
        }
        for (const { door, open } of doors.doors) if (open > 0.5) opened.add(door.id);
        return story.isAsleep('ti');
      },
      DAY_BEGINS.night - DAY_BEGINS.evening + 1,
    );
    for (const [id, { steps, leap }] of paths) {
      // On foot all the way: nobody is ever suddenly somewhere else.
      expect(steps * DT, id).toBeGreaterThan(8);
      expect(leap, id).toBeLessThan((ROUNDS[id]?.pace ?? 0) * DT + 0.02);
    }
    // The hut has no door to swing, and those of the houses that one can go into stand open.
    expect([...opened]).toEqual([]);
  });

  it('leads in and out again at noon, for whoever has nothing to tell', () => {
    const lunch = ROUNDS.ti?.lunch?.[0] ?? 0;
    // Tí waits for the page; the page has been found, and Na wants to hear of it.
    const { story, who, postOf, run, until } = villageAt(lunch - 2);
    expect(story.hasNews('ti')).toBe(false);
    run(1);
    expect(who('ti').isHome).toBe(true);
    expect(until(() => who('ti').atHome, 60)).toBeGreaterThan(8);
    // At the table, where one can sit down beside him.
    expect(who('ti').placement.seat).toBeDefined();
    expect(who('ti').indoors).toBe(false);
    expect(story.hasLeft('ti')).toBe(true);
    expect(until(() => who('ti').isHome, 160)).toBeGreaterThan(40);
    const { x, z } = who('ti').placement;
    expect([x, z]).toEqual([postOf('ti').x, postOf('ti').z]);
  });

  it('does not begin at noon for whoever has something to tell', () => {
    const lunch = ROUNDS.ti?.lunch?.[0] ?? 0;
    const { story, who, run } = villageAt(lunch - 2, 'page-found');
    expect(story.hasNews('ti') || story.hasNews('na')).toBe(true);
    const [teller, other] = story.hasNews('na') ? (['na', 'ti'] as const) : (['ti', 'na'] as const);
    run(40);
    expect(who(teller).isHome).toBe(true);
    expect(who(other).isHome).toBe(story.hasNews(other));
  });

  it('is interrupted by whoever stands in it, greets them, or has a word with them', () => {
    const { story, who, run, until } = villageAt((ROUNDS.ti?.evening[0] ?? 0) - 1);
    until(() => who('ti').walking && Math.abs(who('ti').placement.x) < 6, 20);
    const ti = who('ti');
    const spot = (): { x: number; y: number; z: number } => {
      const { x, z, facing } = ti.placement;
      return { x: x - Math.sin(facing) * 0.9, y: 0, z: z - Math.cos(facing) * 0.9 };
    };
    // Somebody stands there: he waits for them, and looks up.
    const ahead = spot();
    run(1.5, ahead);
    const waits = { ...ti.placement };
    expect(ti.speed).toBe(0);
    // Spoken to he stays for as long as it takes, and longer than he would wait.
    expect(story.talkTo('ti')).toBe(true);
    run(8, ahead);
    expect([ti.placement.x, ti.placement.z]).toEqual([waits.x, waits.z]);
    expect(ti.asleep || ti.atHome).toBe(false);
    story.skip();
    run(2);
    expect(Math.hypot(ti.placement.x - waits.x, ti.placement.z - waits.z)).toBeGreaterThan(1);
    // A greeting is returned.
    run(1);
    const { x, z } = ti.placement;
    story.hail(x + 3, z);
    run(0.5, { x: x + 3, y: 0, z });
    expect(ti.speed).toBe(0);
    until(() => ti.atHome, 60);
    expect(ti.atHome).toBe(true);
  });

  it('ends for the father on the settee, for all to see, and in bed once nobody looks', () => {
    const { story, hush, who, until, run } = villageAt((ROUNDS.father?.evening[0] ?? 0) - 1);
    until(() => who('father').placement.seat !== undefined, 90);
    const father = who('father');
    expect(father.placement.seat).toBeDefined();
    expect([father.indoors, father.walking, story.hasLeft('father')]).toEqual([false, false, true]);
    // It gets late, and the player sits opposite him.
    hush.look(father.placement.x - 2, father.placement.z, 1, 0);
    until(() => story.isAsleep('ti'), 200);
    run(1);
    expect(story.isAsleep('father')).toBe(false);
    hush.look(AWAY.x, AWAY.z, 0, -1);
    run(DT);
    expect(story.isAsleep('father')).toBe(true);
    expect(father.bed?.lies).toBeGreaterThan(0.3);
  });

  it('is behind them already for whoever comes back late in the evening', () => {
    const { story, who, run } = villageAt(DAY_BEGINS.night - 25);
    run(DT);
    expect([who('ti').atHome, who('na').atHome]).toEqual([true, true]);
    expect(who('father').placement.seat).toBeDefined();
    // The last to shut up shop is still under way.
    expect(who('bac-tu').walking).toBe(true);
    expect(story.isAsleep('mother')).toBe(false);
  });

  it('has them back at their places in the morning, on foot', () => {
    const { story, who, until } = villageAt(DAY_BEGINS.dawn - 5);
    until(() => story.isAsleep('ti'), 1);
    expect(COMMUTERS.every((id) => story.isAsleep(id))).toBe(true);
    let walked = 0;
    const took = until(
      () => {
        walked = Math.max(walked, story.villagers.filter(({ walking }) => walking).length);
        return COMMUTERS.every((id) => who(id).isHome);
      },
      DAY_LENGTH - DAY_BEGINS.dawn + 60,
    );
    expect(walked).toBe(COMMUTERS.length);
    expect(took).toBeLessThan(DAY_LENGTH - DAY_BEGINS.dawn + 55);
  });
});

describe('the night by the river', () => {
  it('has ông Lái back in the circle after every trip with the ferry', () => {
    const { story, who, run } = villageAt(DAY_BEGINS.night - 40, 'lantern-taken');
    run(1);
    const theirs = NEIGHBORHOOD_STORY.gathering?.find(({ id }) => id === 'ong-lai');
    expect(theirs).toBeDefined();
    expect(who('ong-lai').placement).toMatchObject({ x: theirs?.x, z: theirs?.z });
    // The player is among them by now.
    const near = { x: -76, y: 0, z: 5 };
    story.setAway('ong-lai', true);
    run(5, near);
    story.setAway('ong-lai', false);
    run(1, near);
    expect(who('ong-lai').placement).toMatchObject({ x: theirs?.x, z: theirs?.z });
  });
});

describe('a visit in the evening', () => {
  it('is welcomed by whoever lives there, who then says what there is to say', () => {
    const { story, run } = villageAt(DAY_BEGINS.night - 25, 'page-found');
    run(DT);
    const hear = (id: SpeakerId): string[] => {
      const said: string[] = [];
      expect(story.talkTo(id)).toBe(true);
      for (let line = 0; line < 20 && story.dialogue; line += 1) {
        said.push(story.dialogue.line);
        story.advance();
      }
      run(STORY_CONFIG.talkPause + DT);
      return said;
    };
    // She sits at the table, and nobody has to knock.
    expect([story.isAtHome('na'), story.isIndoors('na')]).toEqual([true, false]);
    // News is never kept waiting for the morning; without any the greeting is all there is.
    expect(hear('na').slice(0, 2)).toEqual(['home-na-1', 'page-back-1']);
    expect(hear('ti')).toEqual(['home-ti-1']);
  });

  it('is over for everybody when the story wants them to stay up', () => {
    const { story, progress, who, run, until } = villageAt(DAY_BEGINS.night - 40);
    run(DT);
    expect(who('ti').atHome).toBe(true);
    progress.mark('last-page-missing');
    expect(story.restless).toBe(true);
    run(1);
    expect(who('ti').walking).toBe(true);
    until(() => who('ti').isHome, 40);
    expect(who('ti').isHome).toBe(true);
  });
});
