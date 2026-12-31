import { describe, expect, it } from 'vitest';
import { KEEPSAKE_IDS } from '../../src/data/collectibles';
import { ENCOUNTER_CONFIG } from '../../src/data/encounters';
import { STORY_CONFIG } from '../../src/data/story';
import { EMPTY_HUD, type GameplayHud } from '../../src/game/GameplayHud';
import { HudReporter } from '../../src/game/systems/HudReporter';
import { NewsFeed } from '../../src/game/systems/NewsFeed';
import type { AreaNotice } from '../../src/game/systems/InteractionSystem';
import {
  DT,
  NOWHERE,
  ROUTE,
  SAFE_ZONE,
  setupField,
  VANG,
  VANG_HOME,
  type Field,
} from './encounterField';

/** A board to read, far from both dogs, and a sign next to where Vàng lives. */
const BOARD: AreaNotice = { id: 'board', x: 0, z: 34, radius: 2 };
const SIGN: AreaNotice = { id: 'sign', x: VANG_HOME.x + 2.5, z: VANG_HOME.z + 1, radius: 2 };
const { noticeDuration, noticeRange, teaseRange } = ENCOUNTER_CONFIG;

function setup() {
  return setupField({ notices: [BOARD, SIGN] });
}

/** Stands the player east of Vàng, the given distance away, until Vàng has seen them. */
function faceVang({ stand, until, dog }: Field, distance: number): void {
  until('Vàng sees the player', () => {
    const { x, z } = dog('vang').body.position;
    stand(x + distance, z);
    return dog('vang').brain.seesPlayer;
  });
}

describe('what interacting does', () => {
  it('is nothing where nothing is in reach', () => {
    const { interactions, player, run } = setup();
    run(0.5);
    expect([interactions.action, interactions.target, interactions.openNotice]).toEqual([
      null,
      null,
      null,
    ]);
    expect(interactions.trigger(player.position)).toBeNull();
  });

  it('reads a notice within its radius, and puts it away again', () => {
    const { interactions, player, stand, step } = setup();
    stand(BOARD.x + 2.1, BOARD.z);
    step();
    expect(interactions.action).toBeNull();

    stand(BOARD.x + 1.9, BOARD.z);
    step();
    expect([interactions.action, interactions.target]).toEqual(['read', 'board']);
    expect(interactions.trigger(player.position)).toBe('read');
    expect(interactions.openNotice).toBe('board');
    // The same button now closes it.
    expect(interactions.action).toBe('close');
    expect(interactions.trigger(player.position)).toBe('close');
    expect([interactions.openNotice, interactions.action]).toEqual([null, 'read']);
  });

  it('closes a notice by itself after a while, when its reader walks off, and on reset', () => {
    const timed = setup();
    timed.stand(BOARD.x, BOARD.z + 1);
    timed.step();
    timed.interactions.trigger(timed.player.position);
    timed.run(noticeDuration - 0.5);
    expect(timed.interactions.openNotice).toBe('board');
    timed.run(0.6);
    expect(timed.interactions.openNotice).toBeNull();

    const walker = setup();
    walker.stand(BOARD.x, BOARD.z + 1);
    walker.step();
    walker.interactions.trigger(walker.player.position);
    // Out of reach of the button, but still close enough to read on.
    walker.stand(BOARD.x, BOARD.z + noticeRange - 0.2);
    walker.step();
    expect([walker.interactions.action, walker.interactions.openNotice]).toEqual([null, 'board']);
    walker.stand(BOARD.x, BOARD.z + noticeRange + 0.2);
    walker.step();
    expect(walker.interactions.openNotice).toBeNull();

    const reset = setup();
    reset.stand(BOARD.x, BOARD.z + 1);
    reset.step();
    reset.interactions.trigger(reset.player.position);
    reset.interactions.reset();
    expect(reset.interactions.openNotice).toBeNull();
  });

  it('leaves what was handed over in the hand until it is put away on purpose', () => {
    const { interactions, player, run, stand, step } = setup();
    // The press that was meant for the last word does not cost anybody the postcard.
    interactions.hand('postcard', player.position);
    expect([interactions.action, interactions.target]).toEqual(['close', 'postcard']);
    run(STORY_CONFIG.talkPause - 0.1);
    expect(interactions.trigger(player.position)).toBe('close');
    expect(interactions.openNotice).toBe('postcard');
    run(noticeDuration + 5);
    expect(interactions.openNotice).toBe('postcard');
    expect(interactions.trigger(player.position)).toBe('close');
    expect(interactions.openNotice).toBeNull();

    interactions.hand('postcard', player.position);
    stand(player.position.x + noticeRange + 0.2, player.position.z);
    step();
    expect(interactions.openNotice).toBeNull();
  });

  it('teases a dog that sees the player from within the tease range, not from beyond', () => {
    const near = setup();
    faceVang(near, teaseRange - 0.3);
    near.step();
    expect([near.interactions.action, near.interactions.target]).toEqual(['tease', 'Vàng']);

    const far = setup();
    faceVang(far, teaseRange + 0.4);
    far.step();
    expect(far.dog('vang').brain.seesPlayer).toBe(true);
    expect(far.interactions.action).toBeNull();
  });

  it('does not tease a dog that cannot see the player', () => {
    // A tall wall between the dog and the player.
    const wall = {
      kind: 'box' as const,
      x: VANG_HOME.x + 2,
      z: VANG_HOME.z,
      halfX: 0.2,
      halfZ: 6,
      yaw: 0,
      minY: 0,
      maxY: 3,
    };
    const { interactions, stand, run, dog } = setupField({ solids: [wall] });
    stand(VANG_HOME.x + 4, VANG_HOME.z);
    run(1);
    expect(dog('vang').playerDistance).toBeLessThan(teaseRange);
    expect(dog('vang').brain.seesPlayer).toBe(false);
    expect(interactions.action).toBeNull();
  });

  it('picks whatever is nearest: the dog or the sign', () => {
    const { interactions, stand, step, dog, until } = setup();
    // On the sign, with Vàng further away but in range.
    until('Vàng sees the player', () => {
      stand(SIGN.x + 1.2, SIGN.z);
      return dog('vang').brain.seesPlayer;
    });
    step();
    expect(dog('vang').playerDistance).toBeGreaterThan(1.2);
    expect(interactions.action).toBe('read');

    // Next to the dog, with the sign further away but in range.
    const { x, z } = dog('vang').body.position;
    stand(x + 0.9, z + 0.4);
    step();
    step();
    expect(interactions.target).toBe('Vàng');
  });

  it('teases a dog from afar: it barks, then gives chase although the player kept away', () => {
    const field = setup();
    const { interactions, encounters, player, until, dog, log } = field;
    faceVang(field, VANG.triggerRadius + 1);
    field.step();
    expect(interactions.trigger(player.position)).toBe('tease');
    expect(log.at(-1)).toMatch(/vang \w+>BARK_REACT:teased/);
    // The prompt is gone at once, and a second press does nothing.
    expect(interactions.action).toBeNull();
    expect(interactions.trigger(player.position)).toBeNull();
    until('the chase', () => encounters.kind === 'escape', 3);
    expect(dog('vang').playerDistance).toBeGreaterThan(VANG.triggerRadius);
  });

  it('turns the warning of a dog into a chase when teased while it barks', () => {
    const field = setup();
    const { interactions, encounters, player, until, dog, step } = field;
    until('the warning', () => {
      const { x, z } = dog('vang').body.position;
      field.stand(x + VANG.triggerRadius + 1, z);
      return encounters.warningDog !== null;
    });
    step();
    expect(interactions.action).toBe('tease');
    expect(interactions.trigger(player.position)).toBe('tease');
    until('the chase', () => encounters.kind === 'escape', 3);
  });

  it('offers no dog the player has just been moved away from', () => {
    // No sign beside Vàng here: the dog is the only thing in reach.
    const field = setupField();
    const { interactions, encounters, player, stand, log } = field;
    faceVang(field, 3);
    field.step();
    expect(interactions.action).toBe('tease');

    // Elsewhere, and looked at before the dogs have looked again: what Vàng sensed a step ago
    // was three meters, and must not count.
    stand(NOWHERE.x, NOWHERE.z);
    interactions.update(DT, player.position);
    expect(interactions.action).toBeNull();
    expect(interactions.trigger(player.position)).toBeNull();

    // The same after a respawn, which clears the target at once.
    faceVang(field, 3);
    field.step();
    expect(interactions.action).toBe('tease');
    stand(NOWHERE.x, NOWHERE.z);
    interactions.reset();
    expect([interactions.action, interactions.target]).toEqual([null, null]);
    interactions.update(DT, player.position);
    expect(interactions.trigger(player.position)).toBeNull();
    expect(log.some((line) => line.includes(':teased'))).toBe(false);
    expect(encounters.kind).toBe('none');
  });

  it('finds a dog again a step after the player was put next to it', () => {
    const field = setupField();
    const { interactions, stand, dog, until } = field;
    faceVang(field, 5.5);
    field.step();
    expect(interactions.action).toBe('tease');
    interactions.reset();
    field.step();
    // The step in which the dogs look again offers nothing yet.
    expect(interactions.action).toBeNull();
    until(
      'the prompt',
      () => {
        const { x, z } = dog('vang').body.position;
        stand(x + 5.5, z);
        return interactions.action === 'tease';
      },
      1,
    );
  });

  it('describes itself for the debug panel', () => {
    const { interactions, player, stand, step } = setup();
    const info: Record<string, number | string | boolean> = {};
    interactions.describe(info);
    expect(info).toEqual({ prompt: '', 'prompt.target': '', notice: '' });
    stand(BOARD.x, BOARD.z + 1);
    step();
    interactions.trigger(player.position);
    interactions.describe(info);
    expect(info).toEqual({ prompt: 'close', 'prompt.target': 'board', notice: 'board' });
  });
});

describe('what the HUD is told', () => {
  function reporting() {
    const field = setup();
    const published: GameplayHud[] = [];
    const { encounters, interactions, progress, sandals, ride } = field;
    const news = new NewsFeed(progress);
    const reporter = new HudReporter(
      {
        encounters,
        interactions,
        progress,
        news,
        sandals,
        ride,
        story: { dialogue: null },
        pastimes: { view: null },
        games: { board: null, verse: null },
        photo: { view: null },
        stock: null,
        pillion: { riding: false },
        friends: { plight: null },
        life: { word: null, hunger: null },
        fair: { ahead: false },
        clock: progress.clock,
      },
      (hud) => published.push(hud),
    );
    const step = (): void => {
      field.step();
      news.update(DT, encounters.result !== null);
      reporter.report();
    };
    const run = (seconds: number): void => {
      for (let i = 0; i < Math.round(seconds / DT); i += 1) step();
    };
    const until = (what: string, condition: () => boolean, seconds = 30): void => {
      for (let i = 0; i < seconds / DT; i += 1) {
        if (condition()) return;
        step();
      }
      throw new Error(`Never happened: ${what}`);
    };
    const last = (): GameplayHud => {
      const hud = published.at(-1);
      if (!hud) throw new Error('Nothing published');
      return hud;
    };
    return { ...field, published, reporter, step, run, until, last };
  }

  it('starts with an empty snapshot and then keeps quiet while nothing changes', () => {
    const { published, reporter, run } = reporting();
    reporter.report();
    expect(published).toEqual([
      {
        ...EMPTY_HUD,
        keepsakes: { found: 0, total: KEEPSAKE_IDS.length },
        sandals: 2,
        time: { part: 'morning', day: 1, fair: false },
      },
    ]);
    run(5);
    expect(published).toHaveLength(1);
  });

  it('follows a prompt and a notice', () => {
    const { stand, step, player, interactions, last, reporter } = reporting();
    stand(BOARD.x, BOARD.z + 1);
    step();
    expect(last().prompt).toEqual({ action: 'read', target: 'board' });
    interactions.trigger(player.position);
    reporter.report();
    expect(last()).toMatchObject({ prompt: { action: 'close', target: 'board' }, notice: 'board' });
    stand(NOWHERE.x, NOWHERE.z - 5);
    step();
    expect(last()).toMatchObject({ prompt: null, notice: null });
  });

  it('says whether a warning was asked for: then backing off no longer helps', () => {
    const field = reporting();
    const { until, dog, encounters, interactions, player, last, stand } = field;
    until('the warning', () => {
      const { x, z } = dog('vang').body.position;
      stand(x + VANG.triggerRadius + 1, z);
      return encounters.warningDog !== null;
    });
    field.step();
    expect(last().warning).toEqual({ dog: 'Vàng', teased: false });
    expect(interactions.trigger(player.position)).toBe('tease');
    field.step();
    expect(last().warning).toEqual({ dog: 'Vàng', teased: true });
    until('the chase', () => encounters.kind === 'escape', 3);
    field.step();
    expect(last().warning).toBeNull();
  });

  it('follows a chase from the warning to the result, once per second of the countdown', () => {
    const field = reporting();
    const { published, until, run, stand, dog, encounters, last } = field;
    until('the warning', () => {
      const { x, z } = dog('vang').body.position;
      stand(x + 3, z);
      return encounters.warningDog !== null;
    });
    field.step();
    expect(last()).toMatchObject({ warning: { dog: 'Vàng', teased: false }, encounter: null });

    until('the chase', () => encounters.kind === 'escape');
    // Up where the dog cannot get: the chase runs its time.
    stand(VANG_HOME.x + 4, VANG_HOME.z, 1);
    field.step();
    expect(last()).toMatchObject({
      warning: null,
      encounter: { kind: 'escape', dog: 'Vàng', secondsLeft: VANG.chaseDuration },
    });
    const before = published.length;
    until('the end', () => encounters.kind === 'none');
    field.step();
    // One snapshot per second counted down, and one for the result: not one per step.
    expect(published.length - before).toBeLessThanOrEqual(VANG.chaseDuration + 2);
    const { escapeScore, escapeBonus } = ENCOUNTER_CONFIG;
    const score = escapeScore + VANG.chaseDuration * escapeBonus;
    expect(last()).toMatchObject({
      score,
      encounter: null,
      result: {
        outcome: 'escaped-tired',
        dog: 'Vàng',
        run: null,
        score,
        points: score,
        best: score,
      },
    });
    run(ENCOUNTER_CONFIG.resultDuration + 0.2);
    expect(last()).toMatchObject({ score, result: null });
  });

  it('tells the news after the outcome of a game, not over it', () => {
    const { until, stand, encounters, last, run, progress, step, published } = reporting();
    until('the warning', () => {
      stand(VANG_HOME.x + 3, VANG_HOME.z);
      return encounters.kind === 'escape';
    });
    stand(SAFE_ZONE.maxX - 1, 0);
    step();
    progress.collect('kite');
    step();
    expect(last()).toMatchObject({
      result: { outcome: 'escaped-safe' },
      news: null,
      keepsakes: { found: 1, total: KEEPSAKE_IDS.length },
    });
    run(ENCOUNTER_CONFIG.resultDuration);
    expect(last()).toMatchObject({ result: null, news: { kind: 'keepsake', id: 'kite' } });
    run(3);
    expect(last().news).toBeNull();
    const quiet = published.length;
    run(3);
    expect(published).toHaveLength(quiet);
  });

  it('follows the markers of a route', () => {
    const field = reporting();
    const { until, stand, dog, encounters, last, walkTowards, reporter } = field;
    until('Mực bolts', () => {
      const { x, z } = dog('muc').body.position;
      stand(x - 3, z);
      return encounters.kind === 'pursuit';
    });
    field.step();
    expect(last().encounter).toEqual({
      kind: 'pursuit',
      dog: 'Mực',
      secondsLeft: ROUTE.timeLimit,
      collected: 0,
      total: ROUTE.markers.length,
    });
    const [first] = ROUTE.markers;
    for (let i = 0; i < 10 / DT && encounters.collected === 0; i += 1) {
      walkTowards(first?.x ?? 0, first?.z ?? 0, 6);
      reporter.report();
    }
    expect(last().encounter).toMatchObject({ collected: 1, total: ROUTE.markers.length });
    stand(SAFE_ZONE.maxX - 1, 0);
    field.step();
    expect(last()).toMatchObject({ encounter: null, result: { outcome: 'pursuit-left' } });
  });
});
