import { Mesh, PerspectiveCamera, Vector3, type BufferGeometry, type Material } from 'three';
import { describe, expect, it } from 'vitest';
import { PAIR_COUNT, type HeistPlayer, type HeistState } from '../../shared/sandalHeist';
import type { SoundCue } from '../../src/game/audio/soundCues';
import { BASKET_SLOTS, HEIST_BASKET } from '../../src/game/entities/Heist/heistBasketShape';
import { VICTIM_PAIRS } from '../../src/game/entities/Heist/sandalPairs';
import { PlayerAnimator } from '../../src/game/entities/Player/PlayerAnimator';
import { PlayerController } from '../../src/game/entities/Player/PlayerController';
import type { PosedFellow } from '../../src/game/entities/Heist/PlayerHands';
import type { Spot } from '../../src/game/navigation/Spot';
import { holeShare } from '../../src/game/pastimes/heist/holeShare';
import { CollisionWorld } from '../../src/game/physics/CollisionWorld';
import { Hush } from '../../src/game/systems/Hush';
import { HEIST_PLACE as place } from '../../src/game/world/countryside/dogYardLayout';
import { HeistStage } from '../../src/scenes/HeistStage';
import type { Word } from '../../src/data/words';
import { disposeObject3D } from '../../src/utils/disposeObject3D';

const STEP = 1 / 60;
const [CU_LI, BE_ROM] = [64, 65];
const none = { count: 0, by: null };
const QUIET: HeistState = {
  ...{ phase: 'heist', left: 100, round: 1, basket: [], goal: 5, appetite: 0.4, ending: null },
  ...{ waves: none, bolts: none, whistles: none, alarms: none, bites: none },
  players: [
    { who: 0, role: 'sneaks', points: 0, load: [] },
    { who: CU_LI, role: 'watches', points: 0, load: [] },
    { who: BE_ROM, role: 'lures', points: 0, load: [] },
  ],
};
const loads = (mine: readonly number[], childs: readonly number[] = []): HeistPlayer[] =>
  QUIET.players.map((one) => ({
    ...one,
    load: one.who === 0 ? mine : one.who === CU_LI ? childs : [],
  }));

/** The stage of the game, for whoever stands at a spot; the test says how the round stands. */
function setUp(at: Spot = { x: -10, z: -72 }, fellows: readonly PosedFellow[] = []) {
  const world = new CollisionWorld([], { minX: -100, maxX: 100, minZ: -100, maxZ: 100 });
  const player = new PlayerController(world, { ...at, y: 0, yaw: 0 });
  const animator = new PlayerAnimator();
  const heard: { cue: SoundCue; spot: Spot }[] = [];
  const words: Word[] = [];
  const stage = new HeistStage({
    ...{ place, world, hush: new Hush(), ways: null, hour: () => null, player, animator },
    ...{ name: () => 'Bi', seat: () => null, room: null, fellows: () => fellows },
    ...{ emit: () => undefined, pack: null },
    say: (word) => {
      words.push(word);
    },
    hear: (cue, spot) => {
      heard.push({ cue, spot: { ...spot } });
    },
  });
  let state: HeistState = QUIET;
  Object.defineProperties(stage.pastime, {
    state: { get: () => state },
    load: { get: () => state.players[0]?.load.length ?? 0 },
  });
  const camera = new PerspectiveCamera();
  // From above, so that all of the yard is in the picture.
  camera.position.set(-10, 40, -72);
  camera.lookAt(-10, 0, -72.01);
  let time = 0;
  const set = (change: Partial<HeistState>): void => {
    state = { ...state, ...change };
  };
  const run = (seconds: number): void => {
    for (let step = 0; step < Math.round(seconds / STEP); step += 1) {
      time += STEP;
      animator.step(STEP, { horizontalSpeed: 0, grounded: true, heist: stage.acting });
      stage.step(STEP);
      stage.update();
      stage.cull(1, time, camera);
    }
  };
  run(0.2);
  const thing = (name: string) => stage.object.getObjectByName(name);
  /** Where one of a pair is drawn: the order of the things is that of the pairs. */
  const spotOf = (pair: number, side: -1 | 1): Vector3 => {
    const before = Array.from({ length: pair }, (_, index) => index);
    const halves = before.filter((one) => (VICTIM_PAIRS as readonly number[]).includes(one));
    const alone = (VICTIM_PAIRS as readonly number[]).includes(pair);
    const index = pair * 2 - halves.length + (side > 0 && !alone ? 1 : 0);
    return thing(`heist-sandals-${String(index)}`)?.position.clone() ?? new Vector3(NaN);
  };
  return { stage, animator, player, set, run, spotOf, thing, heard, words };
}

const flat = ({ x, z }: Vector3, to: Spot): number => Math.hypot(x - to.x, z - to.z);
const heapOf = (pair: number): Spot => place.heap[pair] ?? { x: NaN, z: NaN };

describe('the sandals of lấy lại dép', () => {
  it('lie in the heap until somebody has them, and are nowhere twice', () => {
    const { spotOf, stage, set, run, thing } = setUp();
    for (let pair = 0; pair < PAIR_COUNT; pair += 1)
      expect(flat(spotOf(pair, 1), heapOf(pair)), String(pair)).toBeLessThan(0.25);
    // Two of each, and only one of those whose owners have the other one on.
    const count = PAIR_COUNT * 2 - VICTIM_PAIRS.length;
    expect(thing(`heist-sandals-${String(count - 1)}`)).toBeDefined();
    expect(thing(`heist-sandals-${String(count)}`)).toBeUndefined();
    set({ basket: [4, 0], players: loads([7], [9]) });
    run(2);
    const { basket } = place;
    for (const [order, pair] of [4, 0].entries()) {
      const spot = spotOf(pair, 1);
      const slot = BASKET_SLOTS[order] ?? { x: NaN, z: NaN };
      expect(flat(spot, { x: basket.x + slot.x, z: basket.z + slot.z })).toBeLessThan(0.15);
      expect(flat(spot, basket)).toBeLessThan(HEIST_BASKET.radius);
    }
    // In the player's arms, before the chest; and over the fingers of the child, wherever it is.
    expect(flat(spotOf(7, 1), { x: -10, z: -72 })).toBeLessThan(0.45);
    expect(spotOf(7, 1).y).toBeGreaterThan(0.45);
    const kid = stage.pastime.crew.kids[0]?.body ?? { x: NaN, z: NaN };
    expect(flat(spotOf(9, -1), kid)).toBeLessThan(0.6);
    expect(flat(spotOf(9, 1), kid)).toBeLessThan(0.6);
    // Everything else lies where it was.
    for (const pair of [1, 2, 3, 5, 6, 8, 10, 11])
      expect(flat(spotOf(pair, 1), heapOf(pair)), String(pair)).toBeLessThan(0.25);
  });

  it('fly back in an arc once somebody has been bitten, and lie there as before', () => {
    const { spotOf, set, run, heard } = setUp({ x: -12, z: -73 });
    const lay = [spotOf(6, -1), spotOf(6, 1)];
    set({ players: loads([6]) });
    run(1.2);
    expect(flat(spotOf(6, 1), heapOf(6))).toBeGreaterThan(3);
    heard.length = 0;
    set({ players: loads([]), bites: { count: 1, by: 0 } });
    let highest = 0;
    for (let step = 0; step < 40; step += 1) {
      run(0.05);
      const { y } = spotOf(6, 1);
      highest = Math.max(highest, y);
      expect(y).toBeGreaterThanOrEqual(0);
    }
    expect(highest).toBeGreaterThan(1.2);
    expect(spotOf(6, -1).distanceTo(lay[0] ?? new Vector3())).toBeLessThan(0.01);
    expect(spotOf(6, 1).distanceTo(lay[1] ?? new Vector3())).toBeLessThan(0.01);
    // One pair comes down, and is heard once.
    expect(heard.filter(({ cue }) => cue === 'slap')).toHaveLength(1);
  });

  it('stay on the ground until the hands are there, and no other pair goes along', () => {
    const spot = heapOf(3);
    const { spotOf, stage, animator, set, run } = setUp({ x: spot.x, z: spot.z - 0.36 });
    // The game gives it to whoever plays alone at once, and says only then that they took it.
    set({ players: loads([3]) });
    stage.take();
    animator.startHeist('take');
    run(0.1);
    expect(flat(spotOf(3, 1), spot)).toBeLessThan(0.25);
    run(1.4);
    expect(spotOf(3, 1).y).toBeGreaterThan(0.45);
    for (let pair = 0; pair < PAIR_COUNT; pair += 1)
      if (pair !== 3) expect(flat(spotOf(pair, 1), heapOf(pair)), String(pair)).toBeLessThan(0.25);
  });

  it('are in the hands of whoever waits for the answer of a room, and put back if it is no', () => {
    const spot = heapOf(3);
    const { spotOf, stage, animator, run } = setUp({ x: spot.x, z: spot.z - 0.36 });
    stage.take();
    animator.startHeist('take');
    let highest = 0;
    for (let step = 0; step < 30; step += 1) {
      run(0.04);
      highest = Math.max(highest, spotOf(3, 1).y);
    }
    expect(highest).toBeGreaterThan(0.4);
    run(1);
    expect(flat(spotOf(3, 1), spot)).toBeLessThan(0.25);
    expect(spotOf(3, 1).y).toBeLessThan(0.2);
  });
});

describe('the stage of lấy lại dép', () => {
  it('has the fish at the gate only, and gives it to the dogs in the end', () => {
    const { stage, set, run, thing } = setUp({ x: place.lure.x, z: place.lure.z });
    const fish = (): number =>
      ['2', '5', '8', '11'].filter((one) => (thing(`heist-lure-${one}`)?.scale.y ?? 0) > 0.5)
        .length;
    const sneaks = QUIET.players.map((one) => ({ ...one, role: 'sneaks' as const }));
    set({ players: sneaks });
    run(0.8);
    expect(fish()).toBe(0);
    set({ players: sneaks.map((one) => (one.who === 0 ? { ...one, role: 'lures' } : one)) });
    run(0.8);
    expect(fish()).toBe(1);
    set({ phase: 'gather', ending: 'full' });
    run(1);
    expect(fish()).toBe(0);
    const treat = thing('heist-lure-12');
    const whole = treat?.scale.y ?? 0;
    expect(whole).toBeGreaterThan(0.9);
    expect(treat?.position.x).toBeLessThan(place.yard.maxX);
    run(4);
    expect(treat?.scale.y).toBeLessThan(whole * 0.7);
    set({ phase: 'ready', ending: null });
    run(0.2);
    expect(treat?.scale.y).toBe(0);
    disposeObject3D(stage.object);
    stage.dispose();
  });

  it('is heard from where it happens: a friend who whistles, and a bush that somebody is in', () => {
    const { set, run, heard, player } = setUp();
    set({ whistles: { count: 1, by: 0 } });
    run(0.2);
    // The player's own whistle is heard anyway.
    expect(heard).toEqual([]);
    set({ whistles: { count: 2, by: CU_LI } });
    run(0.2);
    expect(heard.map(({ cue }) => cue)).toEqual(['finger-whistle']);
    set({ basket: [1, 8] });
    run(1.2);
    expect(heard.filter(({ cue }) => cue === 'slap')).toHaveLength(2);
    heard.length = 0;
    const { inside, outside } = place.hole;
    const middle = new Vector3((inside.x + outside.x) / 2, 0, (inside.z + outside.z) / 2);
    expect(holeShare(place, middle)).toBe(1);
    player.placeAt(middle, 0);
    // One twig as they come in; whoever does not move does not rustle.
    run(1);
    expect(heard.map(({ cue }) => cue)).toEqual(['leaves']);
    expect(heard[0]?.spot).toMatchObject(inside);
  });

  it('draws it all with a few calls, and lets go of everything', () => {
    const { stage, run } = setUp();
    run(0.5);
    const kept = new Set<BufferGeometry | Material>();
    let draws = 0;
    stage.object.traverse((object) => {
      if (!(object instanceof Mesh)) return;
      const { geometry, material } = object as Mesh;
      draws += 1;
      kept.add(geometry);
      for (const one of [material].flat()) kept.add(one);
    });
    // Five people, whose faces are painted one by one; and all of the things there are.
    expect(draws).toBeLessThan(40);
    const things = ['heist-sandals', 'heist-lure', 'heist-hands'].flatMap((name) =>
      stage.object.getObjectByName(name)?.children.filter((one) => one instanceof Mesh),
    );
    expect(things).toHaveLength(6);
    for (const one of kept)
      (one as BufferGeometry).addEventListener('dispose', () => kept.delete(one));
    disposeObject3D(stage.object);
    stage.dispose();
    expect(kept.size).toBe(0);
  });
});
