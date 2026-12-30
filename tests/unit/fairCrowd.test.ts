import { describe, expect, it } from 'vitest';
import { FAIR_HOURS } from '../../src/data/fair';
import { FAIR_FOLK } from '../../src/data/fairFolk';
import { Footway } from '../../src/game/navigation/Footway';
import type { HomeTrip, HouseDoor } from '../../src/game/navigation/HomeRoads';
import type { FairAct } from '../../src/game/pastimes/fair/fairActs';
import { FairCrowd } from '../../src/game/pastimes/fair/FairCrowd';
import type { WaysHome } from '../../src/game/pastimes/group/Homegoers';
import { CollisionWorld } from '../../src/game/physics/CollisionWorld';
import { FairNight } from '../../src/game/systems/FairNight';

const DT = 1 / 20;
const GROUND = { minX: -10, maxX: 10, minZ: -10, maxZ: 10 };
const [LEAVES] = FAIR_HOURS.leaves;
/** The first of those who look on has a child with them, the second is old, the third alone. */
const [SELLS_TOYS, PARENT, OLD, ALONE, CHILD] = [0, 2, 3, 4, 5] as const;

/** A ground with two stalls and three places to look on from, and a house 40 meters from it. */
function fairOn(time: number) {
  const world = new CollisionWorld([], { minX: -60, maxX: 60, minZ: -60, maxZ: 60 });
  const door: HouseDoor = { id: 'house', x: 40, z: 0, yaw: 0, beds: 9, swings: true };
  const ways: WaysHome = {
    roads: {
      leadHome: ({ x, z }): HomeTrip => ({ to: door.id, way: new Footway([{ x, z }, door]), door }),
    },
    doors: { open: () => undefined },
  };
  const night = new FairNight();
  const crowd = new FairCrowd({
    place: {
      ground: GROUND,
      sellers: [
        { x: -4, z: -6, yaw: Math.PI },
        { x: 4, z: -6, yaw: Math.PI },
      ],
      watchers: [
        { x: -4, z: 4, yaw: Math.PI },
        { x: 0, z: 4, yaw: Math.PI },
        { x: 4, z: 4, yaw: Math.PI },
      ],
    },
    ...{ world, night, ways, hush: { blind: false, sees: () => true } },
  });
  const day = { day: 2, time };
  const until = (hour: number, each: () => void = () => undefined): void => {
    for (; day.time < hour; day.time += DT) {
      night.step({ ...day, engaged: false, told: null }, DT);
      crowd.step(DT);
      each();
    }
  };
  /** One after the other, what somebody has done until then. */
  const watch = (hour: number, ...who: number[]): FairAct[][] => {
    const seen = who.map((): FairAct[] => []);
    until(hour, () => {
      who.forEach((index, at) => {
        const act = crowd.actOf(index);
        if (seen[at]?.at(-1) !== act) seen[at]?.push(act);
      });
    });
    return seen;
  };
  const everybody = crowd.people.map((_, index) => index);
  return { crowd, day, until, watch, everybody };
}

/** Whether these come one after the other among all that somebody has done. */
const inOrder = (acts: readonly FairAct[] | undefined, ...wanted: FairAct[]): boolean => {
  let at = 0;
  for (const act of acts ?? []) if (act === wanted[at]) at += 1;
  return at === wanted.length;
};

describe('the crowd at the fair', () => {
  it('comes with lanterns, puts them down beside itself, and picks them up to go home', () => {
    const { crowd, until, watch, everybody } = fairOn(560);
    until(600);
    const coming = everybody.filter((index) => crowd.goers.isOnTheWay(index));
    expect(coming.length).toBeGreaterThan(0);
    expect(coming.every((index) => crowd.lanternOf(index)?.held === true)).toBe(true);
    const [came] = watch(FAIR_HOURS.choi[0] + 4, OLD);
    expect(inOrder(came, 'walks', 'stoops')).toBe(true);
    const load = crowd.lanternOf(OLD);
    expect(load?.held).toBe(false);
    // Close to their feet, but not on them.
    const away = crowd.people[OLD]?.body.awayFrom(load?.x ?? 0, load?.z ?? 0) ?? 0;
    expect(away).toBeGreaterThan(0.3);
    expect(away).toBeLessThan(0.7);
    until(LEAVES);
    const [went] = watch(FAIR_HOURS.over, OLD);
    expect(inOrder(went, 'stoops', 'walks')).toBe(true);
    expect(load?.held).toBe(true);
    expect(everybody.every((index) => crowd.isGone(index))).toBe(true);
    expect(crowd.goers.anybody).toBe(false);
  });

  it('has a child walk by the hand of whoever brings it, and stand before them there', () => {
    const { crowd, until } = fairOn(560);
    const { parent, body } = crowd.people[CHILD] ?? {};
    expect(parent).toBe(PARENT);
    const leader = crowd.people[PARENT]?.body;
    let hand = 0;
    let most = 0;
    // Before the first of them goes to a stall.
    until(FAIR_HOURS.open[0] + FAIR_FOLK.errand.first - 0.5, () => {
      if (crowd.isGone(CHILD) || !leader) return;
      if (crowd.leads(PARENT)) hand += DT;
      most = Math.max(most, body?.awayFrom(leader.x, leader.z) ?? 0);
    });
    expect(hand).toBeGreaterThan(10);
    expect(most).toBeLessThan(1.2);
    // They look towards positive Z: from there the child is ahead of them.
    expect((body?.z ?? 0) - (leader?.z ?? 0)).toBeGreaterThan(0.3);
    expect(crowd.lanternOf(CHILD)).toBeNull();
  });

  it('buys something at a stall now and then: points, pays, and gives it to the child', () => {
    const { crowd, until, watch } = fairOn(700);
    until(702);
    const treats = new Set<string>();
    let [bought, sold, begged]: (FairAct[] | undefined)[] = [];
    for (let round = 0; round < 8 && !treats.has('pinwheel'); round += 1) {
      [bought, sold, begged] = watch(
        702 + (round + 1) * FAIR_FOLK.errand.every,
        PARENT,
        SELLS_TOYS,
        CHILD,
      );
      const treat = crowd.treatOf(CHILD);
      if (treat) treats.add(treat.kind);
    }
    expect(inOrder(bought, 'walks', 'asks', 'gets', 'pays', 'thanks', 'walks', 'gives')).toBe(true);
    expect(inOrder(sold, 'shows', 'picks', 'hands', 'cashes', 'thanks')).toBe(true);
    expect(begged).toContain('begs');
    expect(crowd.treatOf(CHILD)?.kind).toBe('pinwheel');
    expect(crowd.treatOf(PARENT)).toBeNull();
    // One of them at a time: whoever buys is back at their place before the next one goes.
    expect(crowd.people[PARENT]?.body.awayFrom(-4, 4)).toBeLessThan(0.2);
  });

  it('eats up what it has bought for itself', () => {
    const { crowd, until } = fairOn(700);
    let [ate, had, finished] = [0, false, 0];
    until(900, () => {
      const has = crowd.treatOf(ALONE)?.kind === 'cracker';
      if (has && crowd.actOf(ALONE) === 'eats') ate += DT;
      if (had && !has) finished += 1;
      had = has;
    });
    expect(finished).toBeGreaterThan(0);
    expect(ate).toBeGreaterThan(FAIR_FOLK.eats * 0.4);
  });

  it('claps when somebody has won, each a moment after the other, and not for long', () => {
    const { crowd, until, watch } = fairOn(700);
    until(703);
    crowd.applaud();
    const [old, alone] = watch(704.2, OLD, ALONE);
    expect(old?.at(-1)).toBe('claps');
    expect(alone?.at(-1)).toBe('claps');
    until(704.2 + FAIR_FOLK.acts.applause * 1.3);
    expect([OLD, ALONE].map((index) => crowd.actOf(index))).not.toEqual(['claps', 'claps']);
  });

  it('stands there with its lanterns on the ground for whoever comes in the middle of it', () => {
    const { crowd, until, everybody } = fairOn(800);
    until(800 + DT * 2);
    expect(everybody.every((index) => crowd.stands(index))).toBe(true);
    expect([PARENT, OLD, ALONE].every((index) => crowd.lanternOf(index)?.held === false)).toBe(
      true,
    );
  });

  it('does not come at all on an evening without one', () => {
    const { crowd, day, until, everybody } = fairOn(560);
    day.day = 3;
    let out = 0;
    until(FAIR_HOURS.over, () => {
      out += everybody.filter((index) => !crowd.isGone(index)).length;
    });
    expect(out).toBe(0);
  });
});
