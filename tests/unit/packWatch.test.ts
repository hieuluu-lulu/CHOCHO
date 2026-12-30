import { describe, expect, it } from 'vitest';
import { YARD_DOGS } from '../../src/data/dogs';
import { HEIST_CONFIG } from '../../src/data/heist';
import { PACK_CONFIG } from '../../src/data/pack';
import {
  napsAt,
  noticeRate,
  type Alertness,
  type Trespass,
} from '../../src/game/systems/packSenses';
import { DOG_YARD, HEIST_PLACE } from '../../src/game/world/countryside/dogYardLayout';
import { CREEP, DT, HEAP, shareYard, YardWindow } from './packField';

const { begging, hole, lookout, lure } = HEIST_PLACE;
/** A round, and a moment of it at which the big one is wide awake, or fast asleep, for a while. */
const lasting = (asleep: boolean, seconds: number): number => {
  for (let time = 2; time < 140; time += 0.25)
    if ([0, 0.5, 1].every((share) => napsAt(1, time + share * seconds) === asleep)) return time;
  throw new Error('Not in this round');
};
const ALL = 0.9;
/** Before the nose of the big one, on the side away from the heap. */
const NOSE = { x: HEIST_PLACE.dogs.ven.x + 1.6, z: HEIST_PLACE.dogs.ven.z };

describe('what they hear and see', () => {
  const dog: Alertness = {
    ...{ sight: 9, ears: 1, asleep: false, round: false, begs: false, whistled: false },
  };
  const who: Trespass = { speed: CREEP, taking: false, distance: 4, aside: 0, visible: true };
  const behind = { ...who, aside: Math.PI };

  it('sees whoever is on tiptoe before it, and hears them only close by', () => {
    expect(noticeRate(who, dog)).toBeGreaterThan(0.3);
    expect(noticeRate(behind, dog)).toBe(0);
    expect(noticeRate({ ...behind, distance: 1.5 }, dog)).toBeGreaterThan(0.1);
    expect(noticeRate({ ...who, visible: false }, dog)).toBe(0);
  });

  it('does not see somebody who stands still, unless they do so right before its nose', () => {
    expect(noticeRate({ ...who, speed: 0 }, dog)).toBe(0);
    expect(noticeRate({ ...who, speed: 0, distance: 1.5 }, dog)).toBeGreaterThan(0.2);
  });

  it('hears whoever runs all over the yard, also asleep and with the fish before it', () => {
    const runs = { ...behind, speed: HEIST_CONFIG.run, distance: 9 };
    for (const state of [{}, { asleep: true }, { begs: true }])
      expect(noticeRate(runs, { ...dog, ...state })).toBeGreaterThan(0.8);
  });

  it('hears a pair come out of the heap, and less of everything in its sleep or at the gate', () => {
    const takes = { ...behind, speed: 0, taking: true, distance: 2 };
    const awake = noticeRate(takes, dog);
    expect(awake).toBeGreaterThan(noticeRate({ ...behind, distance: 2 }, dog));
    for (const state of [{ asleep: true }, { begs: true }, { whistled: true }])
      expect(noticeRate(takes, { ...dog, ...state })).toBeLessThan(awake * 0.4);
  });
});

describe('the naps of the big one', () => {
  it('last for as long as they should, and are the same in every window', () => {
    for (const round of [1, 2, 7]) {
      const spells: number[] = [];
      let [since, before] = [0, true];
      for (let time = 0; time < 150; time += 0.05) {
        const naps = napsAt(round, time);
        expect(naps).toBe(napsAt(round, time));
        if (naps !== before) {
          spells.push(time - since);
          [since, before] = [time, naps];
        }
      }
      const { least, most, awake } = PACK_CONFIG.naps;
      spells.forEach((spell, index) => {
        const [from, to] = index % 2 === 0 ? [least, most] : awake;
        expect(spell).toBeGreaterThan(from - 0.1);
        expect(spell).toBeLessThan(to + 0.1);
      });
      expect(spells.length).toBeGreaterThan(12);
    }
    expect(napsAt(1, 20) && napsAt(1, 40)).not.toBe(napsAt(2, 20) && napsAt(3, 40) && 0);
  });

  it('are taken in its place by the heap, and the others do not sleep on duty', () => {
    const yard = new YardWindow();
    yard.run(lasting(true, 2) + 1);
    expect(yard.watch.mindOf('ven')).toBe('asleep');
    expect(yard.dog('ven').asleep).toBe(true);
    for (const id of ['khoang', 'coc'] as const) expect(yard.watch.mindOf(id)).toBe('calm');
    const awake = new YardWindow();
    awake.run(lasting(false, 2) + 1);
    expect([awake.watch.mindOf('ven'), awake.dog('ven').lies]).toEqual(['calm', true]);
    // And the whole time it has not left its bed.
    expect(awake.log.filter((entry) => entry.startsWith('ven'))).toEqual([]);
  });
});

describe('the fish at the gate', () => {
  it('brings them one after the other, the greedy little one first, and lets them go again', () => {
    const yard = new YardWindow();
    const begs = (): string[] => YARD_DOGS.filter((id) => yard.watch.mindOf(id) === 'begs');
    yard.lure(0.25);
    yard.run(1);
    expect(begs()).toEqual(['coc']);
    yard.lure(0.5);
    yard.run(1);
    expect(begs()).toEqual(['khoang', 'coc']);
    yard.lure(0.8);
    yard.run(8);
    expect(begs()).toEqual([...YARD_DOGS]);
    for (const id of YARD_DOGS) {
      const { position } = yard.dog(id).body;
      const away = Math.hypot(position.x - begging[id].x, position.z - begging[id].z);
      expect(away, id).toBeLessThan(1);
      expect(yard.dog(id).body.speed, id).toBeLessThan(0.1);
      // And it looks at whoever has it.
      expect(Math.abs(yard.dog(id).body.bearingTo(lure.x, lure.z)), id).toBeLessThan(0.3);
      expect(Math.abs(yard.dog(id).attention ?? 9), id).toBeLessThan(0.3);
    }
    // A little less of it is no reason to turn round at once.
    yard.lure(0.66);
    yard.run(1);
    expect(begs()).toEqual([...YARD_DOGS]);
    yard.lure(0.4);
    yard.run(1);
    expect(begs()).toEqual(['khoang', 'coc']);
    yard.lure(0);
    yard.run(14);
    expect(begs()).toEqual([]);
    expect(yard.dog('ven').lies || yard.dog('ven').asleep).toBe(true);
    expect(yard.alarms).toEqual([]);
  });

  it('is waved once too often: the nearest is after whoever has it, and only that one', () => {
    const yard = new YardWindow();
    yard.lure(ALL);
    yard.put(lure);
    yard.run(9);
    yard.watch.bolt(lure);
    yard.lure(0);
    expect(yard.watch.hunting).toBe(true);
    yard.run(1.5, () => yard.walk({ x: 6, z: -65 }, 6));
    const after = YARD_DOGS.filter((id) => yard.state(id) === 'CHASE_PLAYER');
    expect(after).toHaveLength(1);
    expect(yard.alarms).toEqual([]);
    yard.run(12, () => yard.walk({ x: 40, z: -65 }, 6));
    expect(yard.log.some((entry) => entry.endsWith('>TUG'))).toBe(false);
    expect(yard.watch.hunting).toBe(false);
  });
});

/** In by the hole on tiptoe, a pair out of the heap, and out again; true once that is done. */
function thief(yard: YardWindow): () => boolean {
  let left = 0.9;
  const legs = [
    () => yard.walk(hole.inside, CREEP),
    () => yard.walk(HEAP, CREEP),
    () => {
      if (left === 0.9) yard.watch.rustle();
      left -= DT;
      return yard.walk(yard.player.position, 0) && left <= 0;
    },
    () => yard.walk(hole.inside, CREEP),
    () => yard.walk(hole.outside, CREEP),
    () => yard.walk({ x: hole.outside.x, z: hole.outside.z - 3 }, CREEP),
  ];
  return () => {
    if (legs[0]?.() === true) legs.shift();
    return legs.length === 0;
  };
}

describe('somebody in the yard', () => {
  it('gets a pair out while all of them are at the gate, whether they wake up or not', () => {
    for (const seed of [1, 2, 3, 4, 5, 6]) {
      const yard = new YardWindow(seed);
      yard.lure(ALL);
      yard.run(8);
      yard.put(hole.outside);
      const steal = thief(yard);
      let done = false;
      yard.run(12, () => {
        done ||= steal();
      });
      expect([done, yard.alarms], String(seed)).toEqual([true, []]);
      expect(yard.watch.doubt).toBeLessThan(0.2);
    }
  });

  it('is heard at once if they run, and all of them come, each a moment later', () => {
    const yard = new YardWindow();
    yard.run(6);
    yard.put(hole.inside);
    let noticed = Infinity;
    yard.run(2.6, () => {
      if (noticed === Infinity) yard.walk({ x: -11, z: -72 }, HEIST_CONFIG.run);
      else yard.walk({ x: -11, z: -72 }, 0);
      if (yard.alarms.length > 0) noticed = Math.min(noticed, yard.time - 6);
    });
    expect(noticed).toBeLessThan(1.6);
    expect(yard.alarms).toHaveLength(1);
    expect(yard.alarms[0]).toMatch(/player$/);
    const barks = yard.log.filter((entry) => entry.endsWith('>BARK_REACT'));
    expect(barks).toHaveLength(3);
    // Whoever is sure has had its ears up first, for everybody to see.
    expect(barks[0]).toMatch(/LISTEN>BARK_REACT$/);
    expect(yard.watch.doubt).toBe(1);
  });

  it('is bitten by one of them, and the others sit down to watch', () => {
    const yard = new YardWindow();
    yard.run(6);
    yard.put({ x: -11, z: -71 });
    // Runs on the spot, more or less, and does not get away.
    yard.run(14, () => {
      if (yard.alarms.length === 0) yard.walk({ x: -11 + Math.sin(yard.time * 4) * 3, z: -71 }, 6);
      else yard.player.horizontalSpeed = 0;
    });
    expect(yard.log.filter((entry) => entry.endsWith('>TUG'))).toHaveLength(1);
    expect(yard.log.filter((entry) => entry.endsWith('CHASE_PLAYER>COOLDOWN'))).toHaveLength(2);
  });

  it('gets away by the hole; they go home, and for a breath they mind nothing', () => {
    const yard = new YardWindow();
    yard.run(6);
    yard.put(hole.inside);
    yard.run(20, () => {
      if (yard.alarms.length === 0) yard.walk(HEAP, HEIST_CONFIG.run);
      else if (yard.player.position.z > hole.outside.z + 0.01) {
        const inside = yard.player.position.z > hole.inside.z + 0.05;
        yard.walk(inside ? hole.inside : hole.outside, HEIST_CONFIG.run);
      } else yard.walk({ x: 10, z: -84 }, HEIST_CONFIG.run);
    });
    expect(yard.alarms).toHaveLength(1);
    expect(yard.log.some((entry) => entry.endsWith('>TUG'))).toBe(false);
    yard.run(12);
    for (const id of YARD_DOGS) {
      const { position } = yard.dog(id).body;
      expect(position.x, id).toBeLessThan(DOG_YARD.maxX);
      expect(position.z, id).toBeGreaterThan(DOG_YARD.minZ);
      expect(yard.watch.mindOf(id), id).not.toBe('after-them');
    }
    expect(yard.watch.doubt).toBe(0);
  });

  it('makes one prick up its ears, and is forgotten if they freeze', () => {
    const yard = new YardWindow();
    yard.run(lasting(false, 3.5));
    yard.put(NOSE);
    // On tiptoe to and fro before the nose of the big one, who is awake.
    let heard = false;
    yard.run(2.5, () => {
      heard ||= yard.state('ven') === 'LISTEN';
      if (heard) yard.player.horizontalSpeed = 0;
      else yard.walk({ x: NOSE.x + 6, z: NOSE.z }, CREEP);
    });
    expect(heard).toBe(true);
    expect(yard.alarms).toEqual([]);
    yard.run(3);
    expect([yard.alarms, yard.watch.doubt]).toEqual([[], 0]);
  });

  it('is no business of theirs outside of the hedge, at the gate, or if they do not play', () => {
    for (const spot of [lookout, lure, { x: hole.outside.x, z: hole.outside.z - 2 }]) {
      const yard = new YardWindow();
      yard.put(spot);
      yard.run(8, () => {
        yard.player.horizontalSpeed = 6;
      });
      expect([yard.alarms, yard.watch.doubt]).toEqual([[], 0]);
    }
    const stranger = new YardWindow();
    if (stranger.scene) stranger.scene.plays = false;
    stranger.put(hole.inside);
    stranger.run(5, () => {
      stranger.player.horizontalSpeed = 6;
    });
    expect([stranger.alarms, stranger.log.some((entry) => entry.includes('BARK'))]).toEqual([
      [],
      false,
    ]);
  });
});

describe('a whistle from the bricks', () => {
  it('turns every head, wakes the big one, and takes half of their doubt away', () => {
    const yard = new YardWindow();
    yard.run(lasting(true, 4));
    yard.put({ x: -13, z: -66 });
    yard.run(3, () => {
      if (yard.watch.doubt < 0.3) yard.walk({ x: -8, z: -66 }, CREEP);
      else yard.player.horizontalSpeed = 0;
    });
    const before = yard.watch.doubt;
    yard.watch.whistle(lookout);
    expect(yard.watch.doubt).toBeCloseTo(before / 2, 5);
    yard.put({ x: 40, z: 0 });
    yard.run(1);
    for (const id of YARD_DOGS) {
      expect(yard.watch.mindOf(id), id).toBe('listens');
      expect(Math.abs(yard.dog(id).body.bearingTo(lookout.x, lookout.z)), id).toBeLessThan(0.3);
    }
    yard.run(PACK_CONFIG.whistle.lasts);
    for (const id of YARD_DOGS) expect(yard.watch.mindOf(id), id).not.toBe('listens');
  });
});

describe('a child who goes for the sandals', () => {
  /** A child that creeps in, stands by the heap, and runs once it is noticed. */
  function child(yard: YardWindow) {
    const spot = { x: hole.inside.x, z: hole.inside.z };
    if (yard.scene) yard.scene.thieves = [spot];
    const go = (to: { x: number; z: number }, speed: number): boolean => {
      const [dx, dz] = [to.x - spot.x, to.z - spot.z];
      const left = Math.hypot(dx, dz);
      const stride = Math.min(speed * DT, left);
      if (left > 1e-6) {
        spot.x += (dx / left) * stride;
        spot.z += (dz / left) * stride;
      }
      return left - stride < 1e-6;
    };
    return { spot, go };
  }

  it('is run off as far as the hedge if a dog is awake, and never bitten', () => {
    const yard = new YardWindow();
    yard.run(lasting(false, 4));
    const { spot, go } = child(yard);
    let closest = Infinity;
    let [out, to] = [false, 1];
    yard.run(12, () => {
      if (yard.alarms.length > 0) {
        if (go(out ? { x: hole.outside.x, z: -86 } : hole.outside, 3.75)) out = true;
      } else if (go({ x: NOSE.x - 1 + to, z: NOSE.z - 0.6 }, 1.9)) to = -to;
      for (const id of YARD_DOGS) {
        const { position } = yard.dog(id).body;
        if (yard.alarms.length > 0)
          closest = Math.min(closest, Math.hypot(position.x - spot.x, position.z - spot.z));
      }
    });
    expect(yard.alarms).toHaveLength(1);
    expect(yard.alarms[0]).toMatch(/thief$/);
    expect(yard.log.some((entry) => entry.endsWith('>SEE_OFF'))).toBe(true);
    expect(closest).toBeGreaterThan(0.6);
    // Nobody was after the player, who was nowhere near.
    expect(yard.log.some((entry) => /CHASE|TUG|BARK/.test(entry))).toBe(false);
    expect(yard.watch.hunting).toBe(false);
    yard.run(8);
    for (const id of YARD_DOGS) expect(yard.watch.mindOf(id), id).not.toBe('after-them');
  });

  it('brings the others down on the player who keeps watch by the hedge', () => {
    const yard = new YardWindow();
    yard.run(lasting(false, 4));
    yard.put(lookout);
    const { go } = child(yard);
    let to = 1;
    yard.run(5, () => {
      if (yard.alarms.length > 0) go(hole.outside, 3.75);
      else if (go({ x: NOSE.x - 1 + to, z: NOSE.z - 0.6 }, 1.9)) to = -to;
    });
    expect(yard.alarms).toHaveLength(1);
    expect(yard.log.filter((entry) => entry.endsWith('>SEE_OFF')).length).toBeGreaterThan(0);
    expect(yard.log.filter((entry) => entry.endsWith('>CHASE_PLAYER')).length).toBeGreaterThan(0);
  });
});

describe('the end of a round', () => {
  it('leaves them ordinary dogs of a yard, who bark at whoever comes in', () => {
    const yard = new YardWindow();
    yard.lure(ALL);
    yard.run(5);
    yard.scene = null;
    yard.run(1);
    expect(yard.watch.doubt).toBe(0);
    for (const id of YARD_DOGS) expect(yard.watch.mindOf(id), id).toBe('calm');
    yard.run(12);
    yard.put({ x: -11, z: -70 });
    yard.run(6);
    expect(yard.log.some((entry) => entry.endsWith('NOTICE_PLAYER>BARK_REACT'))).toBe(true);
  });

  it('is a feast: they eat, lie down content, and have nothing against anybody for a while', () => {
    const yard = new YardWindow();
    yard.lure(ALL);
    yard.run(9);
    yard.scene = null;
    const fish = { x: -6.6, z: -65 };
    yard.watch.treat(fish);
    yard.run(4);
    for (const id of YARD_DOGS) {
      expect(yard.state(id), id).toBe('EAT');
      // All round it, each with its nose to it.
      expect(Math.abs(yard.dog(id).body.bearingTo(fish.x, fish.z)), id).toBeLessThan(0.2);
    }
    yard.run(7.5);
    for (const id of YARD_DOGS) expect(yard.dog(id).lies, id).toBe(true);
    yard.put({ x: -8, z: -65 });
    yard.run(30);
    expect(yard.log.some((entry) => /NOTICE|BARK/.test(entry))).toBe(false);
  });
});

describe('two friends, each in a window of their own', () => {
  it('has the dogs beg to the one while the other takes their time', () => {
    const { windows, keepers, run } = shareYard();
    const [ti, na] = windows;
    ti.put(lure);
    na.put(hole.outside);
    const fish = (): void => {
      for (const window of windows) window.lure(ALL);
    };
    run(9, fish);
    for (const window of windows)
      for (const id of YARD_DOGS) expect(window.watch.mindOf(id), id).toBe('begs');
    expect(keepers).toEqual([0, 0, 0]);
    const steal = thief(na);
    let done = false;
    run(12, () => {
      fish();
      done ||= steal();
    });
    expect([done, ti.alarms, na.alarms]).toEqual([true, [], []]);
  });

  it('sets them on the thief once they are noticed, and the bite comes in their own window', () => {
    const { windows, keepers, run } = shareYard();
    const [ti, na] = windows;
    // Tí keeps far away, and thinks for all of them.
    run(4);
    na.put(hole.inside);
    let after = 0;
    run(12, () => {
      if (na.alarms.length === 0) na.walk({ x: -12, z: -72 }, HEIST_CONFIG.run);
      else na.player.horizontalSpeed = 0;
      const chases = YARD_DOGS.filter((id) => ti.state(id) === 'CHASE_PLAYER').length;
      after = Math.max(after, chases);
    });
    expect([ti.alarms, na.alarms.length]).toEqual([[], 1]);
    expect(after).toBeGreaterThan(1);
    expect(keepers).toContain(1);
    expect(na.log.filter((entry) => entry.endsWith('>TUG'))).toHaveLength(1);
    expect(ti.log.some((entry) => /CHASE|TUG/.test(entry))).toBe(false);
  });

  it('has a dog at the gate go for whoever holds the fish when the other is noticed', () => {
    const { windows, run } = shareYard();
    const [ti, na] = windows;
    ti.put(lure);
    run(9, () => {
      for (const window of windows) window.lure(0.5);
    });
    na.put(hole.inside);
    run(3.5, () => {
      for (const window of windows) window.lure(0.5);
      if (na.alarms.length === 0) na.walk(HEAP, HEIST_CONFIG.run);
      else na.player.horizontalSpeed = 0;
    });
    expect(na.alarms).toHaveLength(1);
    // The big one is after Na, and one from the gate after Tí, each in the window of its own prey;
    // the little one, whose ears are the best, had heard Na as well.
    expect(na.log.some((entry) => entry.startsWith('ven') && entry.endsWith('>CHASE_PLAYER'))).toBe(
      true,
    );
    const atGate = ti.log.filter((entry) => entry.endsWith('BARK_REACT>CHASE_PLAYER'));
    expect(atGate.length).toBeGreaterThan(0);
    expect(ti.watch.hunting).toBe(true);
  });
});
