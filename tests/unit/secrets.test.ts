import { describe, expect, it } from 'vitest';
import {
  SECRET_CONFIG,
  SECRET_IDS,
  SECRET_SPOTS,
  SECRETS,
  takesTwo,
  type SecretDefinition,
  type SecretId,
} from '../../src/data/secrets';
import { ProgressSystem } from '../../src/game/systems/ProgressSystem';
import { createDoings, SecretSystem, type Doings } from '../../src/game/systems/SecretSystem';
import { NEIGHBORHOOD_SECRETS } from '../../src/game/world/neighborhood/neighborhoodSecrets';
import { NEIGHBORHOOD_STORY } from '../../src/game/world/neighborhood/neighborhoodStory';

const DT = 1 / 60;
const DEFINITIONS: readonly (SecretDefinition & { readonly id: SecretId })[] = SECRETS;

/** Somebody who can be told what to do, and what of the hidden missions that has uncovered. */
function watching() {
  const progress = new ProgressSystem();
  const system = new SecretSystem({
    progress,
    places: NEIGHBORHOOD_SECRETS,
    people: NEIGHBORHOOD_STORY.villagers.map((placement) => ({ placement })),
  });
  const me = createDoings();
  const friends = new Map<number, Doings>();
  const run = (seconds: number): void => {
    for (let i = 0; i < Math.round(seconds / DT); i += 1) system.update(DT, me, friends);
  };
  const found = (): readonly string[] =>
    progress
      .getSnapshot()
      .secrets.filter((secret) => secret.found)
      .map(({ id }) => id);
  const invite = (seat = 1): Doings => {
    const friend = createDoings();
    friends.set(seat, friend);
    return friend;
  };
  run(DT);
  return { progress, system, me, friends, run, found, invite };
}

/** Puts somebody at a place of the village. */
function put(who: Doings, at: keyof typeof NEIGHBORHOOD_SECRETS, aside = 0): void {
  const place = NEIGHBORHOOD_SECRETS[at];
  if (!place) throw new Error(`No ${at}`);
  [who.x, who.z] = [place.x + aside, place.z];
}

describe('the list of hidden missions', () => {
  it('names each once, and has a place in the village for all that are done somewhere', () => {
    expect(new Set(SECRET_IDS).size).toBe(SECRET_IDS.length);
    expect(SECRET_IDS).toHaveLength(20);
    expect(Object.keys(NEIGHBORHOOD_SECRETS).sort()).toEqual([...SECRET_SPOTS].sort());
  });

  it('has more of them for one alone than the missions ask for', () => {
    const alone = DEFINITIONS.filter((secret) => !takesTwo(secret));
    expect(alone.length).toBeGreaterThanOrEqual(12);
    expect(DEFINITIONS.length - alone.length).toBeGreaterThanOrEqual(6);
  });
});

describe('hidden missions that one does alone', () => {
  it('finds nothing in somebody who only passes by', () => {
    const { me, run, found } = watching();
    me.afoot = true;
    for (const at of SECRET_SPOTS) {
      put(me, at);
      run(0.5);
    }
    expect(found()).toEqual([]);
  });

  it('counts standing still from when somebody stopped, and only on their own feet', () => {
    const { me, run, found } = watching();
    put(me, 'bird-hut');
    run(10);
    expect(found()).toEqual([]);
    me.afoot = true;
    run(7.5);
    expect(found()).toEqual([]);
    // One step aside, and it begins anew.
    me.x += 0.5;
    run(7.5);
    expect(found()).toEqual([]);
    run(1);
    expect(found()).toEqual(['egret-hush']);
  });

  it('sees a wave at the lighthouse, not one from before', () => {
    const { me, run, found } = watching();
    me.waves += 1;
    run(1);
    put(me, 'lighthouse', 5);
    run(1);
    expect(found()).toEqual([]);
    me.waves += 1;
    run(DT);
    expect(found()).toEqual(['lighthouse-wave']);
  });

  it('wants five hops in one go', () => {
    const { me, run, found } = watching();
    put(me, 'communal-yard');
    const hop = (times: number): void => {
      for (let i = 0; i < times; i += 1) {
        me.hops += 1;
        run(0.8);
      }
    };
    hop(4);
    run(SECRET_CONFIG.inOneGo);
    hop(4);
    expect(found()).toEqual([]);
    hop(1);
    expect(found()).toEqual(['five-hops']);
  });

  it('knows when everybody in the village has been greeted', () => {
    const { me, run, found } = watching();
    const people = NEIGHBORHOOD_STORY.villagers;
    const [ferryman] = people.filter(({ id }) => id === 'ong-lai');
    for (const { x, z } of people.filter((person) => person !== ferryman)) {
      [me.x, me.z] = [x + 2, z];
      me.waves += 1;
      run(4);
    }
    expect(found()).not.toContain('greet-all');
    [me.x, me.z] = [(ferryman?.x ?? 0) + 2, ferryman?.z ?? 0];
    me.waves += 1;
    run(DT);
    expect(found()).toContain('greet-all');
  });

  it('sees a long ride, and a fast one down the tea hill', () => {
    const { me, run, found } = watching();
    me.riding = 5;
    run(60);
    me.riding = 1;
    run(DT);
    me.riding = 5;
    run(80);
    expect(found()).toEqual([]);
    run(11);
    expect(found()).toEqual(['long-ride']);
    put(me, 'tea-hill', 30);
    me.riding = SECRET_CONFIG.rushing + 0.2;
    run(0.5);
    expect(found()).toEqual(['tea-rush', 'long-ride']);
  });

  it.each([
    ['bare-sand', 'beach', { barefoot: true, afoot: true }, 4],
    ['far-swim', 'open-sea', { swimming: true }, 1],
    ['tea-basket', 'plank-bridge', { basket: true }, 0.5],
    ['shrine-flowers', 'field-shrine', { flowers: true }, 3],
    ['salt-mirror', 'salt-pans', { afoot: true }, 6],
  ] as const)('%s is done at the %s', (id, at, doing, seconds) => {
    const { me, run, found } = watching();
    Object.assign(me, doing);
    // Not just anywhere.
    [me.x, me.z] = [0, -300];
    run(seconds + 0.2);
    expect(found()).toEqual([]);
    put(me, at);
    run(seconds + 0.2);
    expect(found()).toEqual([id]);
  });

  it('pays for each once, and tells of it', () => {
    const { progress, me, run } = watching();
    const before = progress.getSnapshot().score;
    put(me, 'islet-landing');
    for (let i = 0; i < 3; i += 1) {
      me.waves += 1;
      run(1);
    }
    expect(progress.getSnapshot().score).toBe(before + SECRET_CONFIG.score);
    expect(progress.takeNews()).toMatchObject({ kind: 'secret', id: 'home-wave', found: 1 });
    expect(progress.takeNews()).toBeNull();
  });
});

describe('hidden missions that take a friend', () => {
  it('cannot be done alone', () => {
    const { me, run, found } = watching();
    Object.assign(me, { floating: true, swimming: true, boat: 2, riding: 5 });
    for (let i = 0; i < 6; i += 1) {
      me.waves += 1;
      me.bells += 1;
      run(1);
    }
    expect(found()).toEqual([]);
  });

  it.each([true, false])('sees a wave that is waved back, whoever began (me: %s)', (mine) => {
    const { me, invite, run, found } = watching();
    const friend = invite();
    friend.x = 4;
    // What they had waved before they came is no wave now.
    friend.waves = 12;
    run(0.1);
    const [first, second] = mine ? [me, friend] : [friend, me];
    first.waves += 1;
    run(1.5);
    expect(found()).toEqual([]);
    second.waves += 1;
    run(DT);
    expect(found()).toEqual(['wave-back']);
  });

  it('does not take a wave from far away, or one of long ago', () => {
    const { me, invite, run, found } = watching();
    const friend = invite();
    friend.x = 30;
    run(0.1);
    [me.waves, friend.waves] = [1, 1];
    run(SECRET_CONFIG.atOnce + 0.2);
    friend.x = 3;
    me.waves += 1;
    run(1);
    expect(found()).toEqual([]);
  });

  it('wants both in the same boat, and long enough', () => {
    const { me, invite, run, found } = watching();
    const friend = invite();
    [me.boat, friend.boat] = [2, 3];
    run(6);
    expect(found()).toEqual([]);
    friend.boat = 2;
    run(4.8);
    expect(found()).toEqual([]);
    run(0.4);
    expect(found()).toEqual(['same-boat']);
  });

  it.each([
    ['float-together', { floating: true, swimming: true }, 4],
    ['side-by-side', { riding: 6 }, 6],
  ] as const)('%s goes on for as long as both do it', (id, doing, seconds) => {
    const { me, invite, run, found } = watching();
    const friend = invite(2);
    Object.assign(me, doing);
    run(seconds + 1);
    Object.assign(friend, doing, { x: 3 });
    run(seconds - 0.2);
    expect(found()).toEqual([]);
    run(0.4);
    expect(found()).toEqual([id]);
  });

  it('takes the old picture again: both still, under the banyan in the fields', () => {
    const { me, invite, run, found } = watching();
    const friend = invite();
    for (const who of [me, friend]) who.afoot = true;
    put(me, 'field-shrine');
    put(friend, 'field-shrine', 2);
    run(3);
    friend.x += 1;
    run(3);
    expect(found()).toEqual([]);
    run(1.2);
    expect(found()).toEqual(['photo-again']);
  });

  it('knows two on one bicycle, also from the one who rides it', () => {
    const { me, invite, run, found } = watching();
    invite();
    me.double = true;
    put(me, 'bamboo-bridge');
    run(0.5);
    expect(found()).toEqual(['two-on-bridge']);
  });

  it('forgets a friend who has left', () => {
    const { me, friends, invite, run, found } = watching();
    const friend = invite();
    friend.bells = 3;
    run(1);
    friends.clear();
    run(1);
    const other = invite();
    other.bells = 9;
    run(0.1);
    me.bells += 1;
    run(1);
    expect(found()).toEqual([]);
    other.bells += 1;
    run(DT);
    expect(found()).toEqual(['bell-choir']);
  });
});
