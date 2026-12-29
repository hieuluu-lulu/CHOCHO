import { describe, expect, it } from 'vitest';
import type { FolkPlacement } from '../../src/data/folk';
import { MISCHIEF, SCOLD_CONFIG as CONFIG, TRAMPLE_CONFIG } from '../../src/data/scolding';
import type { Word } from '../../src/data/words';
import type { Spot } from '../../src/game/navigation/Spot';
import { Apology } from '../../src/game/pastimes/Apology';
import type { PastimeEvent } from '../../src/game/pastimes/Pastime';
import { Scolding, type Elder } from '../../src/game/systems/Scolding';
import { Voices } from '../../src/game/systems/Voices';
import { Child, DT, finish } from './trading';

type Place = Pick<FolkPlacement, 'child' | 'old' | 'task' | 'robe'>;

/** Somebody who writes down what they are asked to do. */
class Neighbour implements Elder {
  atWork = true;
  readonly did: string[] = [];
  readonly placement: Place;
  readonly x: number;
  readonly z: number;

  constructor(x: number, z: number, placement: Place = { task: 'plant' }) {
    [this.x, this.z, this.placement] = [x, z, placement];
  }
  scold(): void {
    this.did.push('scold');
  }
  listen(): void {
    this.did.push('listen');
  }
  soothe(): void {
    this.did.push('soothe');
  }
}

/** A bed of greens to the east of x = 0, and a player who walks along z = 0. */
function village(elders: readonly Neighbour[]) {
  const player = { x: -5, z: 0, speed: 0, riding: false };
  const state = { excused: false, mother: null as Spot | null, leaves: 0 };
  const scolding = new Scolding({
    elders,
    cropAt: (x) => (x > 0 ? 'greens' : null),
    excused: () => state.excused,
    whoIs: () => 'co',
    mother: () => state.mother,
    onTrample: () => {
      state.leaves += 1;
    },
    onScold: () => undefined,
  });
  const wait = (seconds: number): void => {
    for (let step = 0; step < seconds / DT; step += 1) scolding.update(DT, player, false);
  };
  /** To and fro through the greens. Returns after how many meters somebody shouted, if anybody did. */
  const trample = (speed: number, meters: number): number | null => {
    player.speed = speed;
    if (player.x < 1) [player.x] = [1];
    scolding.update(DT, player, false);
    let way = 1;
    for (let gone = 0; gone < meters; gone += speed * DT) {
      if (player.x > 8 || player.x < 1) way = player.x > 8 ? -1 : 1;
      player.x += way * speed * DT;
      const { level } = scolding;
      scolding.update(DT, player, false);
      if (scolding.level > level) return gone;
    }
    return null;
  };
  return { scolding, player, state, wait, trample };
}

describe('trampling a field', () => {
  it('is let pass for a few steps, and then whoever is nearest shouts', () => {
    const [near, far] = [new Neighbour(12, 0), new Neighbour(30, 0)];
    const { scolding, state, trample } = village([far, near]);
    const gone = trample(3.2, 20);
    expect(gone).toBeCloseTo(TRAMPLE_CONFIG.enough / TRAMPLE_CONFIG.walk, 0);
    expect(scolding.view).toEqual({ who: 'co', about: 'greens', level: 1 });
    expect(scolding.shouting).toBe(near);
    expect([near.did, far.did]).toEqual([['scold'], []]);
    // Leaves have flown on the way.
    expect(state.leaves).toBeGreaterThan(3);
  });

  it('is worse at a run, and worst on wheels', () => {
    const walked = village([new Neighbour(12, 0)]).trample(3.2, 20) ?? Infinity;
    const run = village([new Neighbour(12, 0)]).trample(6, 20) ?? Infinity;
    const field = village([new Neighbour(12, 0)]);
    field.player.riding = true;
    const ridden = field.trample(6, 20) ?? Infinity;
    expect(run).toBeLessThan(walked);
    expect(ridden).toBeLessThan(run);
  });

  it('is nobody’s business where nobody sees it, for whoever works there, or in somebody’s arms', () => {
    const lonely = village([new Neighbour(12 + TRAMPLE_CONFIG.seen, 0)]);
    expect(lonely.trample(3.2, 20)).toBeNull();
    const asleep = village([new Neighbour(3, 0, { task: 'sleep' })]);
    expect(asleep.trample(3.2, 20)).toBeNull();
    const child = village([new Neighbour(3, 0, { task: 'stroll', child: true })]);
    expect(child.trample(3.2, 20)).toBeNull();
    const hired = village([new Neighbour(3, 0)]);
    hired.state.excused = true;
    expect(hired.trample(3.2, 20)).toBeNull();
    const { scolding, player } = village([new Neighbour(3, 0)]);
    for (let x = 0.1; x < 12; x += 0.05) {
      player.x = x;
      scolding.update(DT, player, true);
    }
    expect(scolding.level).toBe(0);
  });

  it('is got over: a few steps now, and a few later, are not held against anybody', () => {
    const { scolding, player, trample, wait } = village([new Neighbour(12, 0)]);
    for (let turn = 0; turn < 4; turn += 1) {
      expect(trample(3.2, 3)).toBeNull();
      player.x = -5;
      wait(6);
    }
    expect(scolding.level).toBe(0);
  });
});

describe('mischief', () => {
  it('is let pass so many times, and minded only from close by', () => {
    const { scolding, wait } = village([new Neighbour(0, 5)]);
    for (let ring = 1; ring < MISCHIEF.bell.times; ring += 1)
      scolding.report('bell', { x: 0, z: 0 });
    expect(scolding.level).toBe(0);
    scolding.report('bell', { x: 0, z: 0 });
    expect(scolding.view?.about).toBe('bell');
    wait(CONFIG.lasts + CONFIG.rest + 0.1);
    for (let ring = 0; ring < 20; ring += 1) scolding.report('bell', { x: 0, z: 90 });
    expect(scolding.level).toBe(1);
  });

  it('is told off once at a time, up to the third, and then mother hears of it', () => {
    const elder = new Neighbour(0, 5);
    const { scolding, state, player, wait } = village([elder]);
    scolding.report('crash', { x: 0, z: 0 });
    scolding.report('crash', { x: 0, z: 0 });
    expect(scolding.level).toBe(1);
    for (const level of [2, 3, 3]) {
      wait(CONFIG.lasts + CONFIG.rest + 0.1);
      expect(scolding.view).toBeNull();
      scolding.report('crash', { x: 0, z: 0 });
      expect(scolding.view).toMatchObject({ about: 'crash', level });
    }
    // Not before one comes home, and not over somebody else's words.
    state.mother = { x: player.x + 20, z: 0 };
    wait(CONFIG.lasts + 1);
    expect(scolding.view).toBeNull();
    player.x = state.mother.x - 2;
    wait(0.1);
    expect(scolding.view).toEqual({ who: 'me', about: 'told', level: 3 });
    expect(scolding.cross).toBe(state.mother);
    // It is in her face, and nobody else shakes a fist.
    expect([scolding.scolded, scolding.motherIsCross]).toEqual([true, true]);
    expect(scolding.shouting).toBeNull();
    // Once, and not at every step.
    wait(CONFIG.mother.lasts + 1);
    expect([scolding.view, scolding.scolded, scolding.motherIsCross]).toEqual([null, false, false]);
  });

  it('is forgotten after a while in which one behaves', () => {
    const { scolding, wait } = village([new Neighbour(0, 5)]);
    scolding.report('crash', { x: 0, z: 0 });
    expect(scolding.cross).not.toBeNull();
    wait(CONFIG.forgets + 0.1);
    expect([scolding.level, scolding.cross]).toEqual([0, null]);
  });
});

describe('saying sorry', () => {
  it('is heard out with folded arms, and then it is all right again', () => {
    const elder = new Neighbour(0, 2);
    const { scolding } = village([elder]);
    const heard: PastimeEvent[] = [];
    const apology = new Apology(scolding, (event) => heard.push(event));
    const child = new Child();
    child.goTo({ x: 0, z: 0 });
    expect(apology.distanceFrom(child.position, false)).toBe(Infinity);
    scolding.report('crash', child.position);
    // It comes before whatever else there is to do there; but not from the saddle, or from far off.
    expect(apology.distanceFrom(child.position, false)).toBeLessThan(0.2);
    expect(apology.distanceFrom(child.position, true)).toBe(Infinity);
    apology.interact(child);
    expect([apology.active, apology.carries, apology.action]).toEqual([true, 'sorry', null]);
    expect(Math.cos(child.facing)).toBeCloseTo(-1);
    expect(elder.did.at(-1)).toBe('listen');
    expect(finish(apology, child)).toBeCloseTo(CONFIG.sorry.lasts, 1);
    expect(heard).toEqual(['forgiven']);
    expect(elder.did.at(-1)).toBe('soothe');
    expect(scolding.view).toEqual({ who: 'co', about: 'forgiven', level: 0 });
    expect([scolding.level, scolding.shouting]).toEqual([0, null]);
    expect(apology.distanceFrom(child.position, false)).toBe(Infinity);
  });

  it('settles it with mother as well, once she has said her piece', () => {
    const { scolding, state, player, wait } = village([new Neighbour(0, 5)]);
    for (let time = 0; time < 3; time += 1) {
      scolding.report('crash', { x: 0, z: 0 });
      wait(CONFIG.lasts + CONFIG.rest + 0.1);
    }
    state.mother = { x: player.x, z: 1 };
    wait(0.1);
    scolding.forgive();
    expect(scolding.view).toMatchObject({ who: 'me', about: 'forgiven' });
    expect([scolding.scolded, scolding.motherIsCross]).toEqual([false, false]);
    wait(20);
    expect([scolding.view, scolding.cross]).toEqual([null, null]);
  });

  it('has nothing to be said for by whoever has done nothing', () => {
    const { scolding } = village([new Neighbour(0, 5)]);
    scolding.forgive();
    expect(scolding.view).toBeNull();
  });
});

describe('what is called out', () => {
  const cross: Word = { who: 'co', line: 'greens', tone: 'cross' };
  const kind: Word = { who: 'hang', line: 'tofu', tone: 'kind' };
  const after = (voices: Voices, seconds: number): Word | null => {
    for (let step = 0; step < seconds / DT; step += 1) voices.update(DT);
    return voices.word;
  };

  it('stays for its time, and a kind word waits until a cross one has been heard', () => {
    const voices = new Voices();
    voices.say(cross, 4);
    voices.say(kind, 3);
    expect(voices.word).toBe(cross);
    expect(after(voices, 3.9)).toBe(cross);
    expect(after(voices, 0.3)).toBe(kind);
    expect(after(voices, 3)).toBeNull();
  });

  it('is taken back at once by whoever said it', () => {
    const voices = new Voices();
    voices.say(cross, 4);
    const forgiven: Word = { who: 'co', line: 'forgiven', tone: 'kind' };
    voices.say(forgiven, 3);
    expect(voices.word).toBe(forgiven);
  });

  it('is cut short by whoever is cross', () => {
    const voices = new Voices();
    voices.say(kind, 3);
    voices.say(cross, 4);
    expect(voices.word).toBe(cross);
    voices.hush();
    expect(after(voices, 5)).toBeNull();
  });
});
