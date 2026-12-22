import { describe, expect, it } from 'vitest';
import { DOG_AI_CONFIG } from '../../src/data/dogs';
import { ENCOUNTER_CONFIG } from '../../src/data/encounters';
import type { Solid } from '../../src/game/physics/Solid';
import {
  DT,
  MUC_HOME,
  NOWHERE,
  ROUTE,
  SAFE_ZONE,
  setupField as setup,
  VANG,
  VANG_HOME,
} from './encounterField';

describe('getting away from a dog', () => {
  it('starts when a teased dog gives chase, after its warning', () => {
    const { encounters, teaseVang, until, dog, log } = setup();
    teaseVang();
    expect(dog('vang').brain.state).toBe('BARK_REACT');
    expect(log.at(-1)).toMatch(/vang \w+>BARK_REACT:teased/);
    // The bark is the warning; there is no game yet.
    expect(encounters.kind).toBe('none');
    expect(encounters.warningDog).toBe(dog('vang'));

    until('the chase', () => encounters.kind === 'escape', 3);
    expect(dog('vang').brain.state).toBe('CHASE_PLAYER');
    expect(encounters.dog).toBe(dog('vang'));
    expect(encounters.warningDog).toBeNull();
    expect(encounters.secondsLeft).toBe(VANG.chaseDuration);
  });

  it('starts just the same when the player walks up to a dog that warned', () => {
    const { encounters, stand, until, dog, interactions } = setup();
    stand(VANG_HOME.x + 3, VANG_HOME.z);
    until('the chase', () => encounters.kind === 'escape', 6);
    expect(encounters.dog).toBe(dog('vang'));
    // Nothing to tease while a game runs.
    expect(interactions.action).toBeNull();
  });

  it('is lost when the dog gets to the player, and gives no points', () => {
    const { encounters, teaseVang, until, results } = setup();
    teaseVang();
    until('caught', () => results.length > 0);
    expect(results).toEqual([{ outcome: 'caught', dog: 'Vàng', points: 0, waitSeconds: 0 }]);
    expect(encounters.kind).toBe('none');
    expect(encounters.result).toBe(results[0]);
    expect(encounters.score).toBe(0);
  });

  it('is won by reaching a safe zone: the dog lets go at once', () => {
    const { encounters, teaseVang, until, stand, step, results, dog } = setup();
    teaseVang();
    until('the chase', () => encounters.kind === 'escape');
    stand(SAFE_ZONE.maxX - 1, 0);
    step();
    expect(results).toEqual([
      {
        outcome: 'escaped-safe',
        dog: 'Vàng',
        points: ENCOUNTER_CONFIG.escapeScore,
        waitSeconds: 0,
      },
    ]);
    expect(dog('vang').brain.state).toBe('RETURN_HOME');
    expect(dog('vang').brain.reason).toBe('player-safe');
    expect(encounters.score).toBe(ENCOUNTER_CONFIG.escapeScore);
  });

  it('is won by staying out of reach until the dog is out of breath', () => {
    const { encounters, teaseVang, until, stand, results, dog } = setup();
    teaseVang();
    until('the chase', () => encounters.kind === 'escape');
    // Up on something a dog cannot climb.
    stand(VANG_HOME.x + 4, VANG_HOME.z, 1);
    const seen = new Set<number>();
    until('the dog tires', () => {
      if (encounters.kind === 'escape') seen.add(encounters.secondsLeft);
      return results.length > 0;
    });
    expect(results[0]?.outcome).toBe('escaped-tired');
    expect(results[0]?.points).toBe(ENCOUNTER_CONFIG.escapeScore);
    expect(dog('vang').brain.state).toBe('COOLDOWN');
    // The countdown ran down second by second.
    expect([...seen].sort((a, b) => b - a)).toEqual(
      Array.from({ length: VANG.chaseDuration }, (_, index) => VANG.chaseDuration - index),
    );
  });

  it('is won by outrunning the dog out of its territory', () => {
    const { encounters, teaseVang, until, walkTowards, results } = setup();
    teaseVang();
    until('the chase', () => encounters.kind === 'escape');
    for (let i = 0; i < 20 / DT && results.length === 0; i += 1) walkTowards(60, 30, 6);
    expect(results[0]?.outcome).toBe('escaped-outran');
    expect(results[0]?.points).toBe(ENCOUNTER_CONFIG.escapeScore);
  });

  it('is won by getting out of sight until the dog gives up looking', () => {
    // A long, tall wall north of where Vàng lives.
    const wall: Solid = {
      kind: 'box',
      x: 0,
      z: -6,
      halfX: 9,
      halfZ: 0.3,
      yaw: 0,
      minY: 0,
      maxY: 3,
    };
    const { encounters, teaseVang, until, stand, results, log } = setup({ solids: [wall] });
    teaseVang();
    until('the chase', () => encounters.kind === 'escape');
    stand(0, -16);
    until('the end', () => results.length > 0);
    expect(log.some((entry) => entry.includes('CHASE_PLAYER>SEARCH:lost-sight'))).toBe(true);
    expect(results[0]?.outcome).toBe('escaped-lost');
    expect(results[0]?.points).toBe(ENCOUNTER_CONFIG.escapeScore);
  });

  it('is given up, without points, when the player goes back to the spawn', () => {
    const { encounters, dogs, teaseVang, until, stand, step, results, dog } = setup();
    teaseVang();
    until('the chase', () => encounters.kind === 'escape');
    // What a scene does on a respawn: the spawn is a safe place, but getting there this way is not a win.
    encounters.forfeit();
    dogs.releasePlayer();
    stand(SAFE_ZONE.maxX - 5, 0);
    step();
    expect(results).toEqual([{ outcome: 'forfeit', dog: 'Vàng', points: 0, waitSeconds: 0 }]);
    expect(dog('vang').brain.state).toBe('RETURN_HOME');
    expect(encounters.score).toBe(0);
  });

  it('takes its outcome off the screen after a while', () => {
    const { encounters, teaseVang, until, run, results } = setup();
    teaseVang();
    until('caught', () => results.length > 0);
    run(ENCOUNTER_CONFIG.resultDuration - 0.2);
    expect(encounters.result).not.toBeNull();
    run(0.3);
    expect(encounters.result).toBeNull();
  });
});

describe('score farming', () => {
  /** Sets Vàng off, by walking up to it, and runs to safety. */
  function escapeOnce({ encounters, stand, until, step, dog, results }: ReturnType<typeof setup>) {
    const before = results.length;
    until('Vàng at peace', () => ['IDLE', 'WANDER'].includes(dog('vang').brain.state), 40);
    until(
      'the chase',
      () => {
        const { x, z } = dog('vang').body.position;
        stand(x + 3, z);
        return encounters.kind === 'escape';
      },
      20,
    );
    stand(SAFE_ZONE.maxX - 1, 0);
    step();
    stand(NOWHERE.x, NOWHERE.z);
    const result = results[before];
    if (!result) throw new Error('No result');
    return result;
  }

  it('pays for a dog once per cooldown, however often it is set off', () => {
    const context = setup();
    const { encounters, run } = context;
    const { escapeScore, rewardCooldown } = ENCOUNTER_CONFIG;

    expect(escapeOnce(context).points).toBe(escapeScore);
    const second = escapeOnce(context);
    expect(second.outcome).toBe('escaped-safe');
    expect(second.points).toBe(0);
    expect(second.waitSeconds).toBeGreaterThan(0);
    expect(second.waitSeconds).toBeLessThanOrEqual(rewardCooldown);
    const third = escapeOnce(context);
    expect(third.points).toBe(0);
    expect(third.waitSeconds).toBeLessThan(second.waitSeconds);
    expect(encounters.score).toBe(escapeScore);

    run(rewardCooldown);
    const later = escapeOnce(context);
    expect(later.points).toBe(escapeScore);
    expect(later.waitSeconds).toBe(0);
    expect(encounters.score).toBe(escapeScore * 2);
  });

  it('does not let a dog be teased again right after an encounter', () => {
    const { encounters, interactions, teaseVang, until, stand, run, results, dog } = setup();
    teaseVang();
    until('caught', () => results.length > 0);
    const beside = (): void => {
      const { x, z } = dog('vang').body.position;
      stand(x + 2.6, z);
    };
    // It pants, goes home and rests: all that time there is nothing to tease.
    for (let i = 0; i < (ENCOUNTER_CONFIG.teaseCooldown - 0.5) / DT; i += 1) {
      beside();
      run(DT);
      expect(interactions.action).toBeNull();
      expect(encounters.canTease(dog('vang'))).toBe(false);
    }
  });

  it('cannot tease a dog that is busy with the player already', () => {
    const { encounters, interactions, teaseVang, player, dog } = setup();
    teaseVang();
    // It took the bait once; a second press while it barks does nothing.
    expect(encounters.canTease(dog('vang'))).toBe(false);
    expect(encounters.tease(dog('vang'), player.position)).toBe(false);
    interactions.update(DT, player.position);
    expect(interactions.trigger(player.position)).toBeNull();
  });
});

describe('following a dog along its route', () => {
  /** Walks up to Mực until it bolts and its game starts. */
  function startle({ encounters, stand, until, dog }: ReturnType<typeof setup>): void {
    until(
      'Mực bolts',
      () => {
        const { x, z } = dog('muc').body.position;
        stand(x - 3, z);
        return encounters.kind === 'pursuit';
      },
      10,
    );
  }

  /** Runs the route marker by marker at a sprint. Returns the furthest the dog ever was ahead. */
  function follow(context: ReturnType<typeof setup>, speed = 6): number {
    const { encounters, walkTowards, dog } = context;
    let furthest = 0;
    for (let i = 0; i < 60 / DT && encounters.kind === 'pursuit'; i += 1) {
      const next = encounters.markers[encounters.collected];
      if (!next) break;
      walkTowards(next.x, next.z, speed);
      furthest = Math.max(furthest, dog('muc').playerDistance);
    }
    return furthest;
  }

  it('starts when the dog bolts, and shows the route', () => {
    const context = setup();
    const { encounters, dog, log } = context;
    startle(context);
    expect(log.at(-1)).toMatch(/muc \w+>FLEE_PLAYER:provoked/);
    expect(encounters.dog).toBe(dog('muc'));
    expect(encounters.markers).toBe(ROUTE.markers);
    expect(encounters.collected).toBe(0);
    expect(encounters.secondsLeft).toBe(ROUTE.timeLimit);
  });

  it('has the dog run from marker to marker and wait for a player who falls behind', () => {
    const context = setup();
    const { run, dog, encounters } = context;
    startle(context);
    // The player does not move: the dog runs ahead, then stops to look back.
    run(4);
    const muc = dog('muc');
    expect(muc.brain.state).toBe('FLEE_PLAYER');
    expect(muc.body.speed).toBeLessThan(0.1);
    expect(muc.playerDistance).toBeGreaterThanOrEqual(DOG_AI_CONFIG.fleeComfortDistance);
    expect(muc.playerDistance).toBeLessThan(DOG_AI_CONFIG.fleeComfortDistance + 4);
    // It waits on its route, between where it started and the first markers.
    expect(muc.body.position.x).toBeGreaterThan(MUC_HOME.x);
    expect(Math.abs(muc.body.position.z)).toBeLessThan(1);
    expect(encounters.kind).toBe('pursuit');
  });

  it('is won by passing every marker in order, and the dog ends at the finish', () => {
    const context = setup();
    const { encounters, results, dog, run } = context;
    startle(context);
    const furthest = follow(context);
    expect(results).toEqual([
      {
        outcome: 'pursuit-complete',
        dog: 'Mực',
        points: ENCOUNTER_CONFIG.pursuitScore,
        waitSeconds: 0,
      },
    ]);
    expect(encounters.score).toBe(ENCOUNTER_CONFIG.pursuitScore);
    expect(encounters.markers).toHaveLength(0);
    // The dog stayed in view all the way, and it is done running.
    expect(furthest).toBeLessThan(DOG_AI_CONFIG.fleeComfortDistance + 5);
    const muc = dog('muc');
    expect(['COOLDOWN', 'RETURN_HOME']).toContain(muc.brain.state);
    const finish = ROUTE.markers.at(-1) ?? { x: 0, z: 0 };
    expect(Math.hypot(muc.body.position.x - finish.x, muc.body.position.z - finish.z)).toBeLessThan(
      3,
    );
    // The player standing next to it does not set it off again: it goes home.
    run(20);
    expect(['IDLE', 'WANDER']).toContain(muc.brain.state);
    expect(encounters.kind).toBe('none');
  });

  it('does not count a marker passed out of turn', () => {
    const context = setup();
    const { encounters, stand, run } = context;
    startle(context);
    const [, , third] = ROUTE.markers;
    stand(third?.x ?? 0, third?.z ?? 0);
    run(0.5);
    expect(encounters.collected).toBe(0);
    expect(encounters.kind).toBe('pursuit');
  });

  it('is lost when the time is up, and the dog stops running', () => {
    const context = setup();
    const { until, results, dog, log, encounters } = context;
    startle(context);
    until('the end', () => results.length > 0, ROUTE.timeLimit + 1);
    expect(results).toEqual([
      { outcome: 'pursuit-timeout', dog: 'Mực', points: 0, waitSeconds: 0 },
    ]);
    expect(log.at(-1)).toBe('muc FLEE_PLAYER>COOLDOWN:called-off');
    expect(dog('muc').brain.state).toBe('COOLDOWN');
    expect(encounters.markers).toHaveLength(0);
  });

  it('is lost when the player leaves for a safe zone', () => {
    const context = setup();
    const { stand, step, results } = context;
    startle(context);
    stand(SAFE_ZONE.maxX - 1, 0);
    step();
    expect(results[0]?.outcome).toBe('pursuit-left');
    expect(results[0]?.points).toBe(0);
  });

  it('is given up when the player goes back to the spawn, wherever the dog is', () => {
    const context = setup();
    const { encounters, dogs, run, results, dog } = context;
    startle(context);
    // Long enough for the dog to have run the whole route and to wait at the finish.
    for (let i = 0; i < 12; i += 1) {
      const { x, z } = dog('muc').body.position;
      context.stand(x - 5, z);
      run(1);
    }
    expect(encounters.kind).toBe('pursuit');
    encounters.forfeit();
    dogs.releasePlayer();
    expect(results).toEqual([{ outcome: 'forfeit', dog: 'Mực', points: 0, waitSeconds: 0 }]);
    expect(encounters.kind).toBe('none');
  });

  it('is not offered again while the dog owes no points: it just runs away', () => {
    const context = setup();
    const { encounters, until, stand, dog, run, results } = context;
    startle(context);
    follow(context);
    expect(results).toHaveLength(1);
    stand(NOWHERE.x, NOWHERE.z);
    until('Mực at peace', () => ['IDLE', 'WANDER'].includes(dog('muc').brain.state), 40);

    until(
      'Mực bolts again',
      () => {
        const { x, z } = dog('muc').body.position;
        stand(x - 3, z);
        return dog('muc').brain.state === 'FLEE_PLAYER';
      },
      10,
    );
    expect(encounters.kind).toBe('none');
    expect(encounters.markers).toHaveLength(0);
    run(2);
    expect(results).toHaveLength(1);
  });

  it('leaves a dog without a route to run as it likes', () => {
    const context = setup({ rules: { safeZones: [], pursuits: {} } });
    const { encounters, until, stand, dog } = context;
    until(
      'Mực bolts',
      () => {
        const { x, z } = dog('muc').body.position;
        stand(x - 3, z);
        return dog('muc').brain.state === 'FLEE_PLAYER';
      },
      10,
    );
    expect(encounters.kind).toBe('none');
  });
});

describe('one game at a time', () => {
  it('does not let a second dog take over the game that runs', () => {
    // Both dogs live next to each other here.
    const context = setup();
    const { encounters, teaseVang, until, stand, dog } = context;
    teaseVang();
    until('the chase', () => encounters.kind === 'escape');
    // The player runs past Mực, which bolts: Vàng's chase stays the game.
    until(
      'Mực bolts',
      () => {
        const { x, z } = dog('muc').body.position;
        stand(x - 3, z);
        return dog('muc').brain.state === 'FLEE_PLAYER' || encounters.kind !== 'escape';
      },
      8,
    );
    if (encounters.kind === 'escape') expect(encounters.dog).toBe(dog('vang'));
    expect(encounters.markers).toHaveLength(0);
  });

  it('reports what it knows for the debug panel', () => {
    const context = setup();
    const { encounters, interactions, teaseVang, until } = context;
    const info: Record<string, number | string | boolean> = {};
    teaseVang();
    until('the chase', () => encounters.kind === 'escape');
    encounters.describe(info);
    interactions.describe(info);
    expect(info).toMatchObject({
      score: 0,
      encounter: 'escape',
      'encounter.dog': 'vang',
      'encounter.left': VANG.chaseDuration,
      'encounter.result': '',
      prompt: '',
    });
  });
});
