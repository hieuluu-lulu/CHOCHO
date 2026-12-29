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
    const { encounters, progress, teaseVang, until, results } = setup();
    teaseVang();
    until('caught', () => results.length > 0);
    expect(results).toEqual([
      { outcome: 'caught', dog: 'Vàng', run: null, score: 0, points: 0, best: 0 },
    ]);
    expect(encounters.kind).toBe('none');
    expect(encounters.result).toBe(results[0]);
    expect(progress.score).toBe(0);
  });

  it('is won by reaching a safe zone: the dog lets go at once', () => {
    const { encounters, progress, teaseVang, until, stand, step, results, dog } = setup();
    teaseVang();
    until('the chase', () => encounters.kind === 'escape');
    stand(SAFE_ZONE.maxX - 1, 0);
    step();
    expect(results).toEqual([
      {
        outcome: 'escaped-safe',
        dog: 'Vàng',
        run: null,
        // At once: not a second of the chase had passed.
        score: ENCOUNTER_CONFIG.escapeScore,
        points: ENCOUNTER_CONFIG.escapeScore,
        best: ENCOUNTER_CONFIG.escapeScore,
      },
    ]);
    expect(dog('vang').brain.state).toBe('RETURN_HOME');
    expect(dog('vang').brain.reason).toBe('player-safe');
    expect(progress.score).toBe(ENCOUNTER_CONFIG.escapeScore);
  });

  it('ends in a ditch: the dog looks down at them, and it pays no more than a short chase', () => {
    const { encounters, progress, player, teaseVang, until, run, results, dog } = setup();
    teaseVang();
    until('the chase', () => encounters.kind === 'escape');
    const { x, z } = player.position;
    player.bank = { x, z: z + 1 };
    until('the dog has seen enough', () => results.length > 0, 4);
    expect(results[0]).toMatchObject({ outcome: 'escaped-soaked', dog: 'Vàng' });
    expect(dog('vang').brain.state).toBe('COOLDOWN');
    // As long as they were out of its reach, like any other way out.
    const [won] = [progress.score];
    expect(won).toBeGreaterThan(0);
    expect(won).toBeLessThan(ENCOUNTER_CONFIG.escapeScore * 1.5);
    // Out again, right beside it: it does not begin anew by itself.
    player.bank = null;
    run(2);
    expect(encounters.kind).toBe('none');
    expect(progress.score).toBe(won);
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
    // Held out to the end: every second of it counts.
    const { escapeScore, escapeBonus } = ENCOUNTER_CONFIG;
    expect(results[0]?.points).toBe(escapeScore + VANG.chaseDuration * escapeBonus);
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
    expect(results[0]?.points).toBeGreaterThanOrEqual(ENCOUNTER_CONFIG.escapeScore);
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
    expect(results[0]?.points).toBeGreaterThanOrEqual(ENCOUNTER_CONFIG.escapeScore);
  });

  it('is given up, without points, when the player goes back to the spawn', () => {
    const { encounters, progress, dogs, teaseVang, until, stand, step, results, dog } = setup();
    teaseVang();
    until('the chase', () => encounters.kind === 'escape');
    // What a scene does on a respawn: the spawn is a safe place, but getting there this way is not a win.
    encounters.forfeit();
    dogs.releasePlayer();
    stand(SAFE_ZONE.maxX - 5, 0);
    step();
    expect(results).toEqual([
      { outcome: 'forfeit', dog: 'Vàng', run: null, score: 0, points: 0, best: 0 },
    ]);
    expect(dog('vang').brain.state).toBe('RETURN_HOME');
    expect(progress.score).toBe(0);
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

  it('pays a dog only for beating the record, however often it is set off', () => {
    const context = setup();
    const { progress, run } = context;
    const { escapeScore } = ENCOUNTER_CONFIG;

    expect(escapeOnce(context)).toMatchObject({ score: escapeScore, points: escapeScore });
    for (let round = 0; round < 3; round += 1) {
      // Waiting for longer than any cooldown does not make it pay again.
      run(70);
      expect(escapeOnce(context)).toMatchObject({
        outcome: 'escaped-safe',
        score: escapeScore,
        points: 0,
        best: escapeScore,
      });
    }
    expect(progress.score).toBe(escapeScore);
  });

  it('pays the difference when a longer chase beats the record', () => {
    const context = setup();
    const { encounters, progress, stand, until, dog, results } = context;
    const { escapeScore, escapeBonus } = ENCOUNTER_CONFIG;
    escapeOnce(context);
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
    // Up where the dog does not get, until it tires.
    const { x, z } = dog('vang').body.position;
    stand(x + 3, z, 1);
    until('the end', () => results.length === 2);
    const bonus = VANG.chaseDuration * escapeBonus;
    expect(results[1]).toMatchObject({
      outcome: 'escaped-tired',
      score: escapeScore + bonus,
      points: bonus,
      best: escapeScore + bonus,
    });
    expect(progress.score).toBe(escapeScore + bonus);
  });

  it('starts nothing for a player who stands where it is safe', () => {
    const everywhere = { minX: -40, maxX: 60, minZ: -40, maxZ: 40 };
    const context = setup({ rules: { safeZones: [everywhere], pursuits: { muc: ROUTE } } });
    const { encounters, progress, interactions, player, stand, step, until, run, dog, results } =
      context;
    step();
    // A dog at peace, in reach: from a safe place it cannot be set off.
    const vang = dog('vang');
    stand(vang.body.position.x + 3, vang.body.position.z);
    expect(vang.canBeTeased).toBe(true);
    expect(encounters.tease(vang, player.position)).toBe(false);
    expect(vang.brain.state).not.toBe('BARK_REACT');

    // It warns and comes by itself, as dogs do. That is no game, and there is no prompt.
    until(
      'Vàng chases',
      () => {
        const { x, z } = vang.body.position;
        stand(x + 3, z, 1);
        expect(interactions.action).toBeNull();
        return vang.brain.state === 'CHASE_PLAYER';
      },
      10,
    );
    expect(encounters.kind).toBe('none');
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
    expect(encounters.markers).toHaveLength(0);
    run(VANG.chaseDuration + 3);
    expect(results).toEqual([]);
    expect(progress.score).toBe(0);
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
    const { encounters, progress, results, dog, run } = context;
    startle(context);
    let left = 0;
    const counting = {
      ...context,
      walkTowards: (x: number, z: number, speed: number) => {
        left = encounters.secondsLeft;
        context.walkTowards(x, z, speed);
      },
    };
    const furthest = follow(counting);
    // Every full second that was left on the clock counts.
    const { pursuitScore, pursuitBonus } = ENCOUNTER_CONFIG;
    const score = pursuitScore + (left - 1) * pursuitBonus;
    expect(left).toBeGreaterThan(15);
    expect(results).toEqual([
      { outcome: 'pursuit-complete', dog: 'Mực', run: null, score, points: score, best: score },
    ]);
    expect(progress.score).toBe(score);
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
      { outcome: 'pursuit-timeout', dog: 'Mực', run: null, score: 0, points: 0, best: 0 },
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
    // Close enough behind for the dog to keep running: it runs its whole route and waits at the
    // finish, while the player passes hardly any marker.
    for (let i = 0; i < 12 / DT; i += 1) {
      const { x, z } = dog('muc').body.position;
      context.stand(x - 4, z);
      context.step();
    }
    const finish = ROUTE.markers.at(-1) ?? { x: 0, z: 0 };
    const { x, z } = dog('muc').body.position;
    expect(Math.hypot(x - finish.x, z - finish.z)).toBeLessThan(1);
    expect(dog('muc').brain.state).toBe('FLEE_PLAYER');
    expect(encounters.kind).toBe('pursuit');
    encounters.forfeit();
    dogs.releasePlayer();
    expect(results).toEqual([
      { outcome: 'forfeit', dog: 'Mực', run: null, score: 0, points: 0, best: 0 },
    ]);
    expect(encounters.kind).toBe('none');
    expect(dog('muc').brain.state).not.toBe('FLEE_PLAYER');
    run(1);
    expect(results).toHaveLength(1);
  });

  it('is not offered again for a while after it was won: the dog just runs away', () => {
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

describe('starting over', () => {
  it('gives up the running game and forgets every rest', () => {
    const context = setup();
    const { encounters, stand, until, dog, run, results } = context;
    const bolt = (): void => {
      until(
        'Mực bolts',
        () => {
          const { x, z } = dog('muc').body.position;
          stand(x - 3, z);
          return dog('muc').brain.state === 'FLEE_PLAYER';
        },
        10,
      );
    };
    bolt();
    for (let i = 0; i < 60 / DT && encounters.kind === 'pursuit'; i += 1) {
      const next = encounters.markers[encounters.collected];
      context.walkTowards(next?.x ?? 0, next?.z ?? 0, 6);
    }
    expect(results.map(({ outcome }) => outcome)).toEqual(['pursuit-complete']);
    encounters.restart();
    expect([encounters.kind, encounters.result]).toEqual(['none', null]);

    // Without the restart its route would rest for a minute.
    stand(NOWHERE.x, NOWHERE.z);
    until('Mực at peace', () => ['IDLE', 'WANDER'].includes(dog('muc').brain.state), 40);
    bolt();
    expect(encounters.kind).toBe('pursuit');
    encounters.restart();
    expect(encounters.kind).toBe('none');
    run(0.1);
    expect(encounters.result).toBeNull();
  });
});

describe('one game at a time', () => {
  it('does not let a second dog take over the game that runs', () => {
    const context = setup();
    const { encounters, teaseVang, until, stand, dog, results } = context;
    teaseVang();
    until('the chase', () => encounters.kind === 'escape');
    // The player is put next to Mực, thirty meters off. Mực bolts while Vàng still looks for
    // them: Vàng's chase stays the game, and Mực's route is not shown.
    until(
      'Mực bolts',
      () => {
        const { x, z } = dog('muc').body.position;
        stand(x - 3, z);
        return dog('muc').brain.state === 'FLEE_PLAYER';
      },
      8,
    );
    expect(encounters.kind).toBe('escape');
    expect(encounters.dog).toBe(dog('vang'));
    expect(encounters.markers).toHaveLength(0);
    expect(results).toHaveLength(0);
  });

  it('leaves a chase alone that was under way when another game ended', () => {
    const context = setup();
    const { encounters, progress, until, stand, step, run, dog, results, log } = context;
    // Mực's game runs; meanwhile the player walks up to Vàng, which gives chase for nothing.
    until(
      'Mực bolts',
      () => {
        const { x, z } = dog('muc').body.position;
        stand(x - 3, z);
        return encounters.kind === 'pursuit';
      },
      10,
    );
    until(
      'Vàng chases',
      () => {
        const { x, z } = dog('vang').body.position;
        stand(x + 3, z);
        return dog('vang').brain.state === 'CHASE_PLAYER';
      },
      10,
    );
    expect(encounters.kind).toBe('pursuit');
    // Mực's game ends: the player has left for the safe zone. Vàng is still at it.
    stand(SAFE_ZONE.maxX - 1, 0);
    step();
    expect(results.map(({ outcome }) => outcome)).toEqual(['pursuit-left']);
    expect(dog('vang').brain.state).toBe('CHASE_PLAYER');

    // Out of its sight until it searches, then back in front of its nose.
    stand(NOWHERE.x, NOWHERE.z);
    until('Vàng searches', () => dog('vang').brain.state === 'SEARCH', 5);
    until(
      'Vàng finds the player',
      () => {
        const { x, z } = dog('vang').body.position;
        stand(x + 3, z, 1);
        return dog('vang').brain.state === 'CHASE_PLAYER';
      },
      5,
    );
    expect(log.at(-1)).toBe('vang SEARCH>CHASE_PLAYER:found');
    // No game with a countdown of its own in the middle of a chase, and nothing paid for it.
    expect(encounters.kind).toBe('none');
    run(VANG.chaseDuration);
    expect(dog('vang').brain.state).not.toBe('CHASE_PLAYER');
    expect(results).toHaveLength(1);
    expect(progress.score).toBe(0);
  });

  it("shows a dog's warning when the game that hid it ends before the bark does", () => {
    // Mực's round is one marker, next to Vàng: the player ends it when they like.
    const marker = { x: VANG_HOME.x + 8, z: VANG_HOME.z + 8 };
    const rules = {
      safeZones: [SAFE_ZONE],
      pursuits: { muc: { markers: [marker], timeLimit: 30 } },
    };
    const context = setup({ rules });
    const { encounters, until, stand, step, dog, results } = context;
    until(
      'Mực bolts',
      () => {
        const { x, z } = dog('muc').body.position;
        stand(x - 3, z);
        return encounters.kind === 'pursuit';
      },
      10,
    );
    until(
      'Vàng warns',
      () => {
        const { x, z } = dog('vang').body.position;
        stand(x + 3, z);
        return dog('vang').brain.state === 'BARK_REACT';
      },
      10,
    );
    // While the other game runs, the HUD has no room for it.
    expect(encounters.warningDog).toBeNull();
    stand(marker.x, marker.z);
    step();
    expect(results.map(({ outcome }) => outcome)).toEqual(['pursuit-complete']);
    expect(dog('vang').brain.state).toBe('BARK_REACT');
    expect(encounters.warningDog).toBe(dog('vang'));

    // And the chase that follows the warning is a game like any other.
    until(
      'the chase',
      () => {
        const { x, z } = dog('vang').body.position;
        stand(x + 3, z);
        return encounters.kind === 'escape';
      },
      3,
    );
    expect(encounters.dog).toBe(dog('vang'));
    expect(encounters.warningDog).toBeNull();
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
      encounter: 'escape',
      'encounter.dog': 'vang',
      'encounter.left': VANG.chaseDuration,
      'encounter.result': '',
      'encounter.points': 0,
      prompt: '',
    });
  });
});
