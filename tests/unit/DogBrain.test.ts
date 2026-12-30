import { describe, expect, it } from 'vitest';
import { DOG_AI_CONFIG, DOG_PROFILES, type DogProfile } from '../../src/data/dogs';
import { PLAYER_CONFIG } from '../../src/data/playerConfig';
import {
  DOG_TRANSITIONS,
  DogBrain,
  type DogSenses,
  type DogTerrain,
} from '../../src/game/entities/Dog/DogBrain';
import { createDuty, DUTY } from '../../src/game/entities/Dog/dogDuty';
import type { TravelStatus } from '../../src/game/entities/Dog/DogNavigator';
import { DOG_STATES, type DogState } from '../../src/game/entities/Dog/DogState';
import type { Spot } from '../../src/game/navigation/Spot';
import { createRandom } from '../../src/utils/createRandom';

const DT = 1 / 60;
const HOME = { x: 0, z: 0 };
const VANG = DOG_PROFILES.vang;
const CATCH_DISTANCE = VANG.radius + PLAYER_CONFIG.radius + DOG_AI_CONFIG.catchGap;

interface Options {
  readonly random?: () => number;
}

/** Ground without walls: there is a spot to stroll to and one to retreat to wherever asked. */
class FakeTerrain implements DogTerrain {
  strolls = true;
  retreats = true;
  /** Where every retreat is, if not simply away from the threat. */
  retreatTo: Spot | null = null;
  retreatCalls = 0;

  pickSpotNear(
    centerX: number,
    centerZ: number,
    _radius: number,
    _random: () => number,
    out: Spot,
  ): boolean {
    out.x = centerX + 2;
    out.z = centerZ + 1;
    return this.strolls;
  }

  pickRetreat(
    fromX: number,
    fromZ: number,
    threatX: number,
    _threatZ: number,
    _homeX: number,
    _homeZ: number,
    _leash: number,
    out: Spot,
  ): boolean {
    this.retreatCalls += 1;
    // Six meters further away from the threat.
    out.x = this.retreatTo?.x ?? fromX + (fromX >= threatX ? 6 : -6);
    out.z = this.retreatTo?.z ?? fromZ;
    return this.retreats;
  }
}

function setup(overrides: Partial<DogProfile> = {}, { random = () => 0.5 }: Options = {}) {
  const profile: DogProfile = { ...VANG, ...overrides };
  const log: string[] = [];
  const terrain = new FakeTerrain();
  const brain = new DogBrain(profile, HOME, terrain, random, (from, to, reason) =>
    log.push(`${from}>${to}:${reason}`),
  );

  const senses: DogSenses = {
    playerX: 50,
    playerZ: 0,
    playerSpeed: 0,
    distance: 50,
    visible: false,
    reachable: true,
    riding: false,
    familiar: false,
    held: false,
    bank: null,
  };
  const self = { x: 0, z: 0, travel: 'idle' as TravelStatus };
  const step = (): void => {
    brain.update(DT, senses, self.x, self.z, self.travel);
  };
  const run = (seconds: number): void => {
    for (let i = 0; i < Math.round(seconds / DT); i += 1) step();
  };
  /** Puts the player in plain view, the given distance away. */
  const show = (distance: number): void => {
    senses.playerX = self.x + distance;
    senses.playerZ = self.z;
    senses.distance = distance;
    senses.visible = true;
  };
  const hide = (): void => {
    senses.visible = false;
  };
  /** Steps until a state is reached and returns the seconds that took. */
  const until = (state: DogState, limit = 60): number => {
    let seconds = 0;
    while (brain.state !== state) {
      step();
      seconds += DT;
      if (seconds > limit) throw new Error(`Still ${brain.state} instead of ${state}`);
    }
    return seconds;
  };
  return { brain, profile, terrain, senses, self, log, step, run, show, hide, until };
}

/** A dog that has just started to chase a player three meters away. */
function chasing(overrides: Partial<DogProfile> = {}) {
  const dog = setup(overrides);
  dog.show(3);
  dog.until('CHASE_PLAYER');
  dog.self.travel = 'moving';
  return dog;
}

function fleeing(overrides: Partial<DogProfile> = {}) {
  const dog = setup({ reaction: 'flee', ...overrides });
  dog.show(3);
  dog.until('FLEE_PLAYER');
  dog.self.travel = 'moving';
  return dog;
}

describe('resting and strolling', () => {
  it('rests, strolls to a spot near home at walking speed and rests again', () => {
    const { brain, self, log, until, run, step } = setup();
    expect([brain.state, brain.intent.action, brain.reason]).toEqual(['IDLE', 'rest', null]);

    // The random source always says 0.5: halfway between the shortest and the longest rest.
    const [shortest, longest] = VANG.restTime;
    expect(until('WANDER')).toBeCloseTo((shortest + longest) / 2, 1);
    expect(brain.intent).toMatchObject({
      action: 'go',
      x: 2,
      z: 1,
      speed: VANG.walkSpeed,
      standOff: 0,
      arrive: DOG_AI_CONFIG.arriveDistance,
    });

    self.travel = 'moving';
    run(3);
    expect(brain.state).toBe('WANDER');
    self.travel = 'arrived';
    step();
    expect([brain.state, brain.intent.action]).toEqual(['IDLE', 'rest']);
    expect(log).toEqual(['IDLE>WANDER:rested', 'WANDER>IDLE:arrived']);
  });

  it('gives up a stroll that is blocked or takes too long', () => {
    const blocked = setup();
    blocked.until('WANDER');
    blocked.self.travel = 'blocked';
    blocked.step();
    expect(blocked.log.at(-1)).toBe('WANDER>IDLE:blocked');

    const slow = setup();
    slow.until('WANDER');
    slow.self.travel = 'moving';
    expect(slow.until('IDLE')).toBeCloseTo(DOG_AI_CONFIG.travelTimeout, 1);
    expect(slow.log.at(-1)).toBe('WANDER>IDLE:timed-out');
  });

  it('ignores how the previous journey went when it sets out again', () => {
    const { brain, self, until, step } = setup();
    until('WANDER');
    self.travel = 'arrived';
    step();
    // Still reported as arrived, but that was the last stroll.
    self.travel = 'idle';
    until('WANDER');
    expect(brain.intent.action).toBe('go');
  });

  it('rests on if there is nowhere to stroll to', () => {
    const { brain, terrain, log, run } = setup();
    terrain.strolls = false;
    run(30);
    expect([brain.state, log]).toEqual(['IDLE', []]);
    terrain.strolls = true;
    run(VANG.restTime[1]);
    expect(brain.state).toBe('WANDER');
  });

  it('draws the length of its rests from the random source', () => {
    const [shortest, longest] = VANG.restTime;
    expect(setup({}, { random: () => 0 }).until('WANDER')).toBeCloseTo(shortest, 1);
    expect(setup({}, { random: () => 0.999 }).until('WANDER')).toBeCloseTo(longest, 1);
  });
});

describe('noticing the player', () => {
  it('notices a player in plain view inside the detection radius, and turns to look', () => {
    const { brain, show, step } = setup();
    show(VANG.detectionRadius - 0.1);
    step();
    expect([brain.state, brain.reason, brain.seesPlayer]).toEqual([
      'NOTICE_PLAYER',
      'noticed-player',
      true,
    ]);
    expect(brain.intent).toMatchObject({ action: 'watch', x: VANG.detectionRadius - 0.1, z: 0 });
  });

  it('notices nobody who is too far away or hidden', () => {
    const far = setup();
    far.show(VANG.detectionRadius + 0.1);
    far.run(2);
    expect(far.brain.state).toBe('IDLE');
    // In sight all the same, which is what keeps a reaction going once it has started.
    expect(far.brain.seesPlayer).toBe(true);

    const hidden = setup();
    hidden.show(2);
    hidden.hide();
    hidden.run(2);
    expect([hidden.brain.state, hidden.brain.seesPlayer]).toEqual(['IDLE', false]);
  });

  it('notices while strolling too', () => {
    const { log, show, step, until } = setup();
    until('WANDER');
    show(4);
    step();
    expect(log.at(-1)).toBe('WANDER>NOTICE_PLAYER:noticed-player');
  });

  it('stares for its reaction delay before it barks', () => {
    const { log, show, step, until } = setup();
    show(5);
    step();
    expect(until('BARK_REACT')).toBeCloseTo(VANG.reactionDelay, 1);
    expect(log.at(-1)).toBe('NOTICE_PLAYER>BARK_REACT:alerted');
  });

  it('loses interest in a player who vanishes, and does not look again at once', () => {
    const { brain, log, show, hide, step, run } = setup();
    show(5);
    step();
    hide();
    run(Math.max(VANG.reactionDelay, DOG_AI_CONFIG.sightMemory) + 0.05);
    expect(log.at(-1)).toBe('NOTICE_PLAYER>IDLE:lost-interest');

    show(5);
    run(0.8);
    expect(brain.state).toBe('IDLE');
    run(0.4);
    expect(brain.state).toBe('NOTICE_PLAYER');
  });

  it('does not lose interest over one missed glimpse at the end of its stare', () => {
    const { brain, log, show, hide, step, run } = setup();
    show(5);
    step();
    run(VANG.reactionDelay - 0.1);
    // Something passes between them just when the stare is over.
    hide();
    run(0.2);
    expect(brain.state).toBe('NOTICE_PLAYER');
    show(4);
    step();
    expect(log.at(-1)).toBe('NOTICE_PLAYER>BARK_REACT:alerted');
  });

  it('keeps reacting to a player who backs off to between the two radii', () => {
    const { log, show, step, until } = setup();
    show(VANG.detectionRadius - 0.1);
    step();
    show(VANG.loseSightRadius - 0.5);
    until('BARK_REACT');
    until('COOLDOWN');
    expect(log.slice(-2)).toEqual([
      'NOTICE_PLAYER>BARK_REACT:alerted',
      'BARK_REACT>COOLDOWN:kept-distance',
    ]);
  });
});

describe('barking', () => {
  it('goes after a player who is still inside the trigger radius when the barking ends', () => {
    const { brain, log, show, until } = setup();
    show(VANG.triggerRadius - 0.1);
    until('BARK_REACT');
    expect(brain.intent.action).toBe('watch');
    expect(until('CHASE_PLAYER')).toBeCloseTo(VANG.barkDuration, 1);
    expect(log.at(-1)).toBe('BARK_REACT>CHASE_PLAYER:provoked');
  });

  it('runs away instead if that is its way, after no more than a yelp', () => {
    const { log, show, until } = setup({ reaction: 'flee' });
    show(3);
    until('BARK_REACT');
    expect(until('FLEE_PLAYER')).toBeCloseTo(0.2, 1);
    expect(log.at(-1)).toBe('BARK_REACT>FLEE_PLAYER:provoked');
  });

  it('bolts in the middle of its barking when the player comes too close', () => {
    const { brain, log, show, run, until } = setup({ reaction: 'flee' });
    show(VANG.triggerRadius + 0.5);
    until('BARK_REACT');
    run(VANG.barkDuration / 2);
    expect(brain.state).toBe('BARK_REACT');
    show(VANG.triggerRadius - 0.1);
    run(DT);
    expect(log.at(-1)).toBe('BARK_REACT>FLEE_PLAYER:provoked');
  });

  it('barks to the end before it chases, however close the player comes', () => {
    const { brain, show, run, until } = setup();
    show(VANG.triggerRadius + 0.5);
    until('BARK_REACT');
    show(1);
    run(VANG.barkDuration - 0.1);
    expect(brain.state).toBe('BARK_REACT');
    run(0.2);
    expect(brain.state).toBe('CHASE_PLAYER');
  });

  it('calms down when the player keeps the distance, ignoring everything until it is home', () => {
    const { brain, self, log, show, run, step, until } = setup();
    show(VANG.triggerRadius + 0.5);
    until('COOLDOWN');
    expect(brain.intent.action).toBe('rest');

    // Right under its nose now, but the dog is catching its breath.
    show(1);
    run(VANG.cooldownDuration - 0.1);
    expect(brain.state).toBe('COOLDOWN');
    run(0.2);
    expect(log.at(-1)).toBe('COOLDOWN>RETURN_HOME:calmed');
    expect(brain.intent).toMatchObject({ action: 'go', ...HOME, standOff: 0 });
    expect(brain.intent.speed).toBeGreaterThan(VANG.walkSpeed);
    expect(brain.intent.speed).toBeLessThan(VANG.runSpeed);

    self.travel = 'moving';
    run(5);
    expect(brain.state).toBe('RETURN_HOME');
    self.travel = 'arrived';
    step();
    expect(log.at(-1)).toBe('RETURN_HOME>IDLE:arrived');
  });

  it('stops trying to get home if the way is blocked or endless', () => {
    for (const [travel, reason] of [
      ['blocked', 'blocked'],
      ['moving', 'timed-out'],
    ] as const) {
      const { self, log, show, until } = setup();
      show(VANG.triggerRadius + 0.5);
      until('RETURN_HOME');
      self.travel = travel;
      until('IDLE');
      expect(log.at(-1)).toBe(`RETURN_HOME>IDLE:${reason}`);
    }
  });
});

describe('chasing', () => {
  it('runs for the player, braking only just inside catching distance', () => {
    const { brain, senses } = chasing();
    senses.playerSpeed = 3;
    brain.update(DT, senses, 0, 0, 'moving');
    expect(brain.intent).toMatchObject({
      action: 'go',
      x: 3,
      z: 0,
      speed: VANG.runSpeed,
      leadSpeed: 3,
    });
    expect(brain.intent.standOff).toBeLessThan(CATCH_DISTANCE);
    expect(brain.intent.standOff).toBeGreaterThan(VANG.radius + PLAYER_CONFIG.radius);
  });

  it('has caught a player it gets close to on the ground', () => {
    const { log, show, step } = chasing();
    show(CATCH_DISTANCE + 0.05);
    step();
    expect(log.at(-1)).toBe('BARK_REACT>CHASE_PLAYER:provoked');
    show(CATCH_DISTANCE - 0.01);
    step();
    expect(log.at(-1)).toBe('CHASE_PLAYER>TUG:caught');
  });

  it('holds on to their shorts until a scrap comes off, and takes that home', () => {
    const { brain, self, log, show, step, until } = chasing();
    show(CATCH_DISTANCE - 0.01);
    until('TUG', 1);
    expect([brain.intent.action, brain.hasTrophy, brain.canBeTeased]).toEqual([
      'watch',
      false,
      false,
    ]);
    // However far the cloth stretches, and whether or not anything comes in between.
    show(CATCH_DISTANCE + 0.6);
    expect(until('COOLDOWN')).toBeCloseTo(DOG_AI_CONFIG.tugDuration, 1);
    expect(log.at(-1)).toBe('TUG>COOLDOWN:tore');
    expect(brain.hasTrophy).toBe(true);
    until('RETURN_HOME');
    expect(brain.hasTrophy).toBe(true);
    self.travel = 'arrived';
    step();
    expect([brain.state, brain.hasTrophy]).toEqual(['IDLE', true]);
    self.travel = 'idle';
    // Rested, it has better things to do.
    until('WANDER');
    expect(brain.hasTrophy).toBe(false);
  });

  it('leaves a player alone whom another dog already has by the shorts', () => {
    const { brain, log, senses, show, step } = chasing();
    senses.held = true;
    show(CATCH_DISTANCE - 0.01);
    step();
    expect(log.at(-1)).toBe('CHASE_PLAYER>COOLDOWN:caught');
    expect(brain.hasTrophy).toBe(false);
  });

  it('lets go, with nothing to show for it, of a player who is out of play', () => {
    const { brain, log, show, until, run } = chasing();
    show(CATCH_DISTANCE - 0.01);
    until('TUG', 1);
    run(0.5);
    brain.releasePlayer();
    expect(log.at(-1)).toBe('TUG>RETURN_HOME:player-safe');
    expect(brain.hasTrophy).toBe(false);
  });

  it('is not set off again by a player who stays beside it, only by one who went away', () => {
    const { brain, self, log, show, hide, run, step, until } = chasing();
    show(CATCH_DISTANCE - 0.01);
    until('RETURN_HOME');
    self.travel = 'arrived';
    step();
    self.travel = 'idle';
    expect(brain.state).toBe('IDLE');

    // Standing right next to it for a minute catches it not once more.
    for (let second = 0; second < 60; second += 1) {
      run(1);
      if (brain.state === 'WANDER') self.travel = 'arrived';
      else self.travel = 'idle';
    }
    expect(log.filter((entry) => entry.endsWith(':caught'))).toHaveLength(1);
    expect(log.filter((entry) => entry.includes('>NOTICE_PLAYER'))).toHaveLength(1);

    // Out of sight for long enough counts as having gone away, like stepping out of its radius.
    hide();
    run(DOG_AI_CONFIG.sightMemory + 0.05);
    self.travel = 'idle';
    show(3);
    until('CHASE_PLAYER');
    expect(log.at(-1)).toBe('BARK_REACT>CHASE_PLAYER:provoked');
  });

  it('cannot catch a player who is out of reach or out of sight', () => {
    const high = chasing();
    high.show(0.5);
    high.senses.reachable = false;
    high.run(2);
    expect(high.brain.state).toBe('CHASE_PLAYER');

    const behindWall = chasing();
    behindWall.show(0.5);
    behindWall.hide();
    behindWall.run(0.5);
    expect(behindWall.brain.state).toBe('CHASE_PLAYER');
  });

  it('tires after its chase duration', () => {
    const { log, until } = chasing();
    expect(until('COOLDOWN')).toBeCloseTo(VANG.chaseDuration, 1);
    expect(log.at(-1)).toBe('CHASE_PLAYER>COOLDOWN:tired');
  });

  it('turns back at the end of its leash', () => {
    const { self, log, step } = chasing();
    self.x = VANG.leashRadius - 0.1;
    step();
    expect(log.at(-1)).toBe('BARK_REACT>CHASE_PLAYER:provoked');
    self.x = VANG.leashRadius + 0.1;
    step();
    expect(log.at(-1)).toBe('CHASE_PLAYER>RETURN_HOME:left-territory');
  });

  it('keeps running to where the player vanished, then searches there', () => {
    const { brain, senses, log, hide, run, until } = chasing();
    hide();
    // The player moves on unseen.
    senses.playerX = 20;
    senses.playerSpeed = 6;
    run(DOG_AI_CONFIG.sightMemory - 0.1);
    expect(brain.state).toBe('CHASE_PLAYER');
    expect(brain.intent).toMatchObject({ action: 'go', x: 3, z: 0, leadSpeed: 0 });

    until('SEARCH');
    expect(log.at(-1)).toBe('CHASE_PLAYER>SEARCH:lost-sight');
    expect(brain.intent).toMatchObject({ action: 'go', x: 3, z: 0, standOff: 0 });
    expect(brain.intent.speed).toBeLessThan(VANG.runSpeed);
  });

  it('loses a player who gets too far away, even in plain view', () => {
    const { log, show, until } = chasing();
    show(VANG.loseSightRadius + 0.5);
    expect(until('SEARCH')).toBeCloseTo(DOG_AI_CONFIG.sightMemory, 1);
    expect(log.at(-1)).toBe('CHASE_PLAYER>SEARCH:lost-sight');
  });
});

describe('somebody who falls into a ditch', () => {
  const BANK = { x: 6, z: 1 };

  it('is not caught, but looked at from the edge, and then left alone', () => {
    const { brain, senses, self, log, run, step, until, show } = chasing();
    senses.bank = BANK;
    show(0.4);
    run(0.5);
    // Right beside them, and still it goes for the bank and not for their shorts.
    expect(brain.state).toBe('CHASE_PLAYER');
    expect(brain.intent).toMatchObject({ action: 'go', ...BANK, standOff: 0, leadSpeed: 0 });
    self.travel = 'arrived';
    step();
    expect(log.at(-1)).toBe('CHASE_PLAYER>COOLDOWN:soaked');
    step();
    expect(brain.intent).toMatchObject({ action: 'watch', x: senses.playerX });
    self.travel = 'idle';
    until('RETURN_HOME');
    // Out again, dripping and right beside it: it has had its fun.
    senses.bank = null;
    run(0.5);
    expect(brain.state).toBe('RETURN_HOME');
    expect(brain.canBeTeased).toBe(false);
  });

  it('is given up on after a moment by a dog that is far off, or cannot get there', () => {
    const far = chasing();
    far.senses.bank = BANK;
    const seconds = far.until('COOLDOWN');
    expect(seconds).toBeGreaterThan(1.5);
    expect(seconds).toBeLessThan(2.5);
    const blocked = chasing();
    blocked.senses.bank = BANK;
    blocked.run(0.2);
    blocked.self.travel = 'blocked';
    blocked.step();
    expect(blocked.brain.reason).toBe('soaked');
  });
});

describe('searching', () => {
  const searching = () => {
    const dog = chasing();
    dog.hide();
    dog.until('SEARCH');
    return dog;
  };

  it('stays where the trail ends and gives up after its search duration', () => {
    const { brain, self, log, run, until } = searching();
    self.travel = 'arrived';
    run(0.1);
    expect(brain.intent.action).toBe('rest');
    // Having stopped, it does not set off again when the journey is reported as over.
    self.travel = 'idle';
    run(0.5);
    expect(brain.intent.action).toBe('rest');

    until('RETURN_HOME');
    expect(brain.stateTime).toBe(0);
    expect(log.at(-1)).toBe('SEARCH>RETURN_HOME:gave-up');
  });

  it('takes as long as its search duration', () => {
    const { until } = searching();
    expect(until('RETURN_HOME')).toBeCloseTo(VANG.searchDuration, 1);
  });

  it('picks the chase up again when the player shows up close by, not when far off', () => {
    const { brain, log, show, run } = searching();
    show(VANG.detectionRadius + 1);
    run(0.3);
    expect(brain.state).toBe('SEARCH');
    show(VANG.detectionRadius - 1);
    run(DT);
    expect(log.at(-1)).toBe('SEARCH>CHASE_PLAYER:found');
  });

  it('ends a pursuit after its duration however often the player is lost and found', () => {
    const { brain, show, hide, step } = chasing();
    let seconds = 0;
    const visited = new Set<DogState>();
    while (brain.state === 'CHASE_PLAYER' || brain.state === 'SEARCH') {
      // Out of view for two seconds, which is long enough to be lost, then in view for one.
      if (Math.floor(seconds) % 3 < 2) hide();
      else show(4);
      step();
      visited.add(brain.state);
      seconds += DT;
      if (seconds > 60) throw new Error('The pursuit never ends');
    }
    expect([...visited]).toEqual(expect.arrayContaining(['CHASE_PLAYER', 'SEARCH']));
    expect(seconds).toBeLessThanOrEqual(VANG.chaseDuration + 2 * DT);
    expect(seconds).toBeGreaterThan(VANG.chaseDuration - VANG.searchDuration);
  });
});

describe('fleeing', () => {
  const { fleeComfortDistance, fleeResumeDistance } = DOG_AI_CONFIG;

  it('runs to a retreat away from the player without braking for it', () => {
    const { brain, terrain } = fleeing();
    expect(brain.intent).toMatchObject({ action: 'go', x: -6, z: 0, speed: VANG.runSpeed });
    expect(brain.intent.standOff).toBeLessThan(0);
    expect(terrain.retreatCalls).toBe(1);
  });

  it('picks the next retreat as soon as it gets to one', () => {
    const { brain, self, terrain, show, step } = fleeing();
    self.x = -6;
    show(3);
    self.travel = 'arrived';
    step();
    expect(brain.intent).toMatchObject({ action: 'go', x: -12 });
    self.travel = 'moving';
    step();
    step();
    expect(terrain.retreatCalls).toBe(2);
  });

  it('stops to look back when far enough away, and runs again when the player closes in', () => {
    const { brain, show, run } = fleeing();
    show(fleeComfortDistance + 0.2);
    run(DT);
    expect(brain.intent).toMatchObject({ action: 'watch', x: fleeComfortDistance + 0.2 });

    // Between the two distances it stays as it is, whichever that was.
    show((fleeComfortDistance + fleeResumeDistance) / 2);
    run(0.5);
    expect(brain.intent.action).toBe('watch');
    show(fleeResumeDistance - 0.2);
    run(DT);
    expect(brain.intent.action).toBe('go');
    show((fleeComfortDistance + fleeResumeDistance) / 2);
    run(0.5);
    expect(brain.intent.action).toBe('go');
  });

  it('picks another retreat when the player gets to its retreat first', () => {
    const { brain, senses, terrain, run } = fleeing();
    // The retreat is at -6; the player is now nearer to it than the dog.
    senses.playerX = -4;
    senses.distance = 4;
    run(0.4);
    expect(brain.intent.x).toBe(-6);
    run(0.2);
    expect(brain.intent.x).toBe(6);
    // Nobody is in the way of that one.
    run(2);
    expect(terrain.retreatCalls).toBe(2);
  });

  it('does not change its mind all the time when it is cut off wherever it turns', () => {
    const { senses, terrain, run } = fleeing();
    terrain.retreatTo = { x: -6, z: 0 };
    senses.playerX = -4;
    senses.distance = 4;
    run(2);
    expect(terrain.retreatCalls).toBeGreaterThanOrEqual(4);
    expect(terrain.retreatCalls).toBeLessThanOrEqual(6);
  });

  it('faces the player when there is nowhere left to run', () => {
    const { brain, terrain, self, show, step } = fleeing();
    terrain.retreats = false;
    self.travel = 'arrived';
    show(2);
    step();
    expect(brain.intent).toMatchObject({ action: 'watch', x: 2 });
  });

  it('tires after its flee duration', () => {
    const { log, until } = fleeing();
    expect(until('COOLDOWN')).toBeCloseTo(VANG.fleeDuration, 1);
    expect(log.at(-1)).toBe('FLEE_PLAYER>COOLDOWN:tired');
  });

  it('lets a player pass whom it knows, wherever it stands, until they tease it', () => {
    const { brain, log, senses, show, run, until } = setup({ reaction: 'flee' });
    senses.familiar = true;
    show(CATCH_DISTANCE + 0.2);
    run(3);
    expect(log.filter((change) => !/^(IDLE|WANDER)>(IDLE|WANDER)/.test(change))).toEqual([]);
    // Nor does one bolt that was calming down when the player became somebody it knows.
    const other = setup({ reaction: 'flee' });
    other.show(VANG.triggerRadius + 0.5);
    other.until('COOLDOWN');
    other.senses.familiar = true;
    other.show(VANG.triggerRadius - 1);
    other.until('IDLE');
    expect(other.log.some((change) => change.includes('FLEE_PLAYER'))).toBe(false);

    expect(brain.tease(1, 0)).toBe(true);
    until('FLEE_PLAYER');
  });

  it('is caught by a player who gets right up to it', () => {
    const { log, show, step } = fleeing();
    show(CATCH_DISTANCE - 0.01);
    step();
    expect(log.at(-1)).toBe('FLEE_PLAYER>COOLDOWN:caught');
  });

  it('stays on its guard while it calms down and on its way home', () => {
    for (const state of ['COOLDOWN', 'RETURN_HOME'] as const) {
      const { brain, log, show, run, until } = setup({ reaction: 'flee' });
      // Barked at a player who kept away, so it never ran.
      show(VANG.triggerRadius + 0.5);
      until(state);
      run(0.3);
      expect(brain.state).toBe(state);
      show(VANG.triggerRadius - 0.1);
      run(DT);
      expect(log.at(-1)).toBe(`${state}>FLEE_PLAYER:provoked`);
      expect(brain.intent).toMatchObject({ action: 'go', speed: VANG.runSpeed });
    }
  });

  it('does not run again once it is spent, until it has been home', () => {
    for (const reason of ['tired', 'caught'] as const) {
      const { brain, self, log, show, run, step, until } = fleeing();
      if (reason === 'caught') show(CATCH_DISTANCE - 0.01);
      until('COOLDOWN');
      expect(log.at(-1)).toBe(`FLEE_PLAYER>COOLDOWN:${reason}`);

      // The player is all over it; it just pants.
      show(1);
      run(VANG.cooldownDuration - 0.1);
      expect(brain.state).toBe('COOLDOWN');
      until('RETURN_HOME');
      self.travel = 'moving';
      run(2);
      expect(brain.state).toBe('RETURN_HOME');
      self.travel = 'arrived';
      step();
      expect(brain.state).toBe('IDLE');

      // Home again, with the player still next to it: it has had its run and takes no notice.
      self.travel = 'idle';
      const transitions = log.length;
      run(1);
      expect(brain.state).toBe('IDLE');
      expect(log).toHaveLength(transitions);

      // Once the player has gone away and comes back, it is its old self again.
      show(VANG.detectionRadius + 0.5);
      step();
      show(3);
      until('FLEE_PLAYER');
      expect(log.slice(-3)).toEqual([
        'IDLE>NOTICE_PLAYER:noticed-player',
        'NOTICE_PLAYER>BARK_REACT:alerted',
        'BARK_REACT>FLEE_PLAYER:provoked',
      ]);
    }
  });

  it('stays where it is for a while once it has shaken the player off', () => {
    const { brain, log, hide, until } = fleeing();
    hide();
    expect(until('COOLDOWN')).toBeCloseTo(DOG_AI_CONFIG.sightMemory, 1);
    expect(log.at(-1)).toBe('FLEE_PLAYER>COOLDOWN:shaken-off');
    expect(brain.intent.action).toBe('rest');
  });
});

describe('releasing the player', () => {
  const reach = (state: DogState) => {
    const dog = state === 'FLEE_PLAYER' ? setup({ reaction: 'flee' }) : setup();
    dog.show(3);
    if (state === 'SEARCH') {
      dog.until('CHASE_PLAYER');
      dog.hide();
    }
    dog.until(state);
    return dog;
  };

  it.each(['NOTICE_PLAYER', 'BARK_REACT', 'CHASE_PLAYER', 'FLEE_PLAYER', 'SEARCH'] as const)(
    'sends a dog home from %s',
    (state) => {
      const { brain, self, log, show, step } = reach(state);
      // Whatever the journey of the old state reported must not end the way home.
      self.travel = 'arrived';
      brain.releasePlayer();
      expect(log.at(-1)).toBe(`${state}>RETURN_HOME:player-safe`);
      // The player is back at the spawn by now.
      show(9);
      self.travel = 'idle';
      step();
      expect(brain.state).toBe('RETURN_HOME');
      expect(brain.intent).toMatchObject({ action: 'go', ...HOME });
    },
  );

  it('does not keep a dog that runs from running again if the player is still there', () => {
    const { brain, log, step } = reach('FLEE_PLAYER');
    brain.releasePlayer();
    step();
    expect(log.at(-1)).toBe('RETURN_HOME>FLEE_PLAYER:provoked');
  });

  it('changes nothing for a dog that is not after the player', () => {
    const idle = setup();
    idle.brain.releasePlayer();
    const cooling = setup();
    cooling.show(VANG.triggerRadius + 0.5);
    cooling.until('COOLDOWN');
    cooling.brain.releasePlayer();
    expect([idle.brain.state, cooling.brain.state]).toEqual(['IDLE', 'COOLDOWN']);
  });
});

describe('being teased', () => {
  it('barks at once from rest, from a stroll and from a stare, and then gives chase', () => {
    for (const from of ['IDLE', 'WANDER', 'NOTICE_PLAYER'] as const) {
      const { brain, log, show, until, step } = setup();
      if (from === 'WANDER') until('WANDER');
      // Further away than it would react to by itself.
      show(VANG.triggerRadius + 1.5);
      if (from === 'NOTICE_PLAYER') step();
      else brain.releasePlayer();
      expect(brain.state).toBe(from === 'NOTICE_PLAYER' ? 'NOTICE_PLAYER' : from);
      expect(brain.canBeTeased).toBe(true);

      expect(brain.tease(3, 4)).toBe(true);
      expect(log.at(-1)).toBe(`${from}>BARK_REACT:teased`);
      expect(brain.intent).toMatchObject({ action: 'watch', x: 3, z: 4 });
      // The whole bark is the warning, as for anyone who walks up to it.
      expect(until('CHASE_PLAYER')).toBeCloseTo(VANG.barkDuration, 1);
      expect(log.at(-1)).toBe('BARK_REACT>CHASE_PLAYER:provoked');
    }
  });

  it('is set off even by a player it had got used to', () => {
    const { brain, self, show, run, step, until } = chasing();
    show(CATCH_DISTANCE - 0.01);
    until('RETURN_HOME');
    self.travel = 'arrived';
    step();
    self.travel = 'idle';
    run(1);
    expect(brain.state).toBe('IDLE');
    expect(brain.tease(1, 0)).toBe(true);
    until('CHASE_PLAYER');
  });

  it('makes a dog that runs bolt after a single yelp', () => {
    const { brain, log, show, until } = setup({ reaction: 'flee' });
    show(VANG.triggerRadius + 1.5);
    brain.releasePlayer();
    brain.tease(5.7, 0);
    expect(until('FLEE_PLAYER')).toBeLessThan(0.3);
    expect(log.at(-1)).toBe('BARK_REACT>FLEE_PLAYER:provoked');
  });

  it('turns a warning into a chase, however far away the player stands', () => {
    const { brain, log, show, until } = setup();
    show(VANG.triggerRadius + 1.5);
    until('BARK_REACT');
    const transitions = log.length;
    expect(brain.tease(6, 0)).toBe(true);
    // It barks on; nothing starts over.
    expect(log).toHaveLength(transitions);
    // Once is enough.
    expect([brain.canBeTeased, brain.tease(6, 0)]).toEqual([false, false]);
    until('CHASE_PLAYER');
    expect(log.at(-1)).toBe('BARK_REACT>CHASE_PLAYER:provoked');
  });

  it('works on a dog that calms down from a warning the player heeded', () => {
    for (const state of ['COOLDOWN', 'RETURN_HOME'] as const) {
      const { brain, log, show, until } = setup();
      show(VANG.triggerRadius + 1.5);
      until(state);
      expect(log.some((entry) => entry.endsWith(':kept-distance'))).toBe(true);
      expect(brain.tease(6, 0)).toBe(true);
      expect(log.at(-1)).toBe(`${state}>BARK_REACT:teased`);
      until('CHASE_PLAYER');
    }
  });

  it('cannot be done to a dog that runs, searches or has had its run', () => {
    for (const state of ['CHASE_PLAYER', 'SEARCH', 'COOLDOWN', 'RETURN_HOME'] as const) {
      const { brain, log, show, hide, until } = setup();
      show(3);
      until('CHASE_PLAYER');
      if (state === 'SEARCH') hide();
      until(state);
      const transitions = log.length;
      expect([state, brain.canBeTeased, brain.tease(1, 1)]).toEqual([state, false, false]);
      expect(log).toHaveLength(transitions);
    }
    const fled = fleeing();
    expect(fled.brain.tease(1, 1)).toBe(false);
  });
});

describe('a sandal that lands beside it', () => {
  it('takes a dog that chases off the player: it runs to the sandal, sniffs, and has had its run', () => {
    for (const from of ['CHASE_PLAYER', 'SEARCH'] as const) {
      const dog = chasing();
      const { brain, self, log, hide, until, run, step } = dog;
      if (from === 'SEARCH') {
        hide();
        until('SEARCH');
      }
      expect(brain.mindsSandals).toBe(true);
      expect(brain.inspect(2, 3)).toBe(true);
      expect(log.at(-1)).toBe(`${from}>INSPECT_SANDAL:distracted`);
      step();
      // Up to it, not onto it.
      expect(brain.intent).toMatchObject({ action: 'go', x: 2, z: 3, speed: VANG.runSpeed });
      expect(brain.intent.standOff).toBeGreaterThan(0.3);
      expect([brain.canBeTeased, brain.mindsSandals, brain.inspect(5, 5)]).toEqual([
        false,
        false,
        false,
      ]);

      self.travel = 'moving';
      run(0.5);
      expect(brain.state).toBe('INSPECT_SANDAL');
      self.travel = 'arrived';
      step();
      // Nose down, legs still: whatever they report now, it stays for its sniff.
      self.travel = 'idle';
      expect(until('COOLDOWN')).toBeCloseTo(VANG.sniffDuration, 1);
      expect(brain.intent.action).toBe('rest');
      expect(log.at(-1)).toBe('INSPECT_SANDAL>COOLDOWN:lost-interest-in-sandal');

      // The player under its nose is of no interest any more, until it has been home.
      dog.show(1);
      until('RETURN_HOME');
      self.travel = 'moving';
      run(1);
      expect(brain.state).toBe('RETURN_HOME');
      expect(log.filter((entry) => entry.includes('>CHASE_PLAYER'))).toHaveLength(1);
    }
  });

  it('is given up when the dog cannot get to it', () => {
    const blocked = chasing();
    blocked.brain.inspect(2, 3);
    blocked.self.travel = 'blocked';
    blocked.step();
    expect(blocked.log.at(-1)).toBe('INSPECT_SANDAL>COOLDOWN:lost-interest-in-sandal');

    const slow = chasing();
    slow.brain.inspect(2, 3);
    slow.self.travel = 'moving';
    expect(slow.until('COOLDOWN')).toBeCloseTo(DOG_AI_CONFIG.sniffTimeout, 1);
  });

  it('means nothing to a dog that chases while it is at peace: that takes teasing', () => {
    for (const state of ['IDLE', 'WANDER', 'BARK_REACT', 'COOLDOWN'] as const) {
      const dog = setup();
      if (state === 'BARK_REACT' || state === 'COOLDOWN') dog.show(VANG.triggerRadius + 1);
      dog.until(state);
      const transitions = dog.log.length;
      expect([dog.brain.mindsSandals, dog.brain.inspect(1, 1)]).toEqual([false, false]);
      expect(dog.log).toHaveLength(transitions);
    }
  });

  it('is fetched by a dog that runs, from whatever it was doing in peace, and then it bolts', () => {
    for (const from of [
      'IDLE',
      'WANDER',
      'NOTICE_PLAYER',
      'BARK_REACT',
      'COOLDOWN',
      'RETURN_HOME',
    ] as const) {
      // Slow to bark, so that there is a bark to be caught in.
      const dog = setup({ reaction: 'flee', barkDuration: 5 });
      const { brain, self, log, show, until, step } = dog;
      if (from !== 'IDLE' && from !== 'WANDER') show(VANG.triggerRadius + 1.5);
      until(from, 90);
      expect(brain.inspect(2, 3), from).toBe(true);
      expect(log.at(-1)).toBe(`${from}>INSPECT_SANDAL:curious`);
      // The thrower stands in plain view; that changes nothing until it has the sandal.
      show(5);
      self.travel = 'moving';
      step();
      expect(brain.intent).toMatchObject({ action: 'go', x: 2, z: 3, speed: VANG.runSpeed });
      self.travel = 'arrived';
      step();
      expect(log.at(-1)).toBe('INSPECT_SANDAL>FLEE_PLAYER:snatched');
      // With the sandal it runs as it does from anybody.
      self.travel = 'idle';
      step();
      expect(brain.intent.action).toBe('go');
    }
  });

  it('is left where it is by a dog that runs and cannot get to it: it bolts all the same', () => {
    const dog = setup({ reaction: 'flee' });
    dog.brain.inspect(2, 3);
    dog.self.travel = 'blocked';
    dog.step();
    expect(dog.log.at(-1)).toBe('INSPECT_SANDAL>FLEE_PLAYER:provoked');
  });

  it('is of no interest to a dog that runs once it has run, or while it runs', () => {
    const fled = fleeing();
    expect([fled.brain.mindsSandals, fled.brain.inspect(1, 1)]).toEqual([false, false]);
    fled.hide();
    fled.until('COOLDOWN');
    expect(fled.brain.inspect(1, 1)).toBe(false);
  });

  it('is forgotten when the player is put back at the spawn', () => {
    const dog = chasing();
    dog.brain.inspect(2, 3);
    dog.brain.releasePlayer();
    expect(dog.log.at(-1)).toBe('INSPECT_SANDAL>RETURN_HOME:player-safe');
  });
});

describe('a player on a bicycle', () => {
  it('is chased, and run from, faster than one on foot', () => {
    const chaser = chasing();
    chaser.step();
    expect(chaser.brain.intent.speed).toBe(VANG.runSpeed);
    chaser.senses.riding = true;
    chaser.step();
    expect(chaser.brain.intent.speed).toBe(VANG.bicycleRunSpeed);
    expect(VANG.bicycleRunSpeed).toBeGreaterThan(VANG.runSpeed);

    const runner = fleeing();
    runner.senses.riding = true;
    runner.step();
    expect(runner.brain.intent).toMatchObject({ action: 'go', speed: VANG.bicycleRunSpeed });
    runner.brain.leadAlong([{ x: 9, z: 0 }]);
    runner.step();
    expect(runner.brain.intent).toMatchObject({ x: 9, speed: VANG.bicycleRunSpeed });
  });
});

describe('leading the player along a route', () => {
  const ROUTE = [
    { x: 8, z: 0 },
    { x: 8, z: 8 },
    { x: 0, z: 8 },
  ];
  const { fleeComfortDistance: COMFORT, fleeResumeDistance: RESUME } = DOG_AI_CONFIG;

  /** A dog that has just bolted and been given the route, with the player close behind. */
  function leading() {
    const dog = fleeing();
    dog.brain.leadAlong(ROUTE);
    dog.step();
    return dog;
  }

  /** Puts the dog at a spot, with the player the given distance behind it. */
  function at(dog: ReturnType<typeof setup>, x: number, z: number, behind: number): void {
    dog.self.x = x;
    dog.self.z = z;
    dog.show(behind);
    dog.step();
  }

  it('runs from marker to marker, through all but the last', () => {
    const dog = leading();
    const { brain, terrain } = dog;
    const asked = terrain.retreatCalls;
    expect(brain.intent).toMatchObject({
      action: 'go',
      ...ROUTE[0],
      speed: VANG.runSpeed,
      standOff: -1,
    });
    at(dog, 7.6, 0, 3);
    expect(brain.intent).toMatchObject({ action: 'go', ...ROUTE[1], standOff: -1 });
    at(dog, 8, 7.7, 3);
    // It comes to rest at the last one.
    expect(brain.intent).toMatchObject({ action: 'go', ...ROUTE[2], standOff: 0 });
    expect(brain.state).toBe('FLEE_PLAYER');
    // It asks nobody where to retreat to.
    expect(terrain.retreatCalls).toBe(asked);
  });

  it('stops to look back at a player who falls behind, and runs on when they catch up', () => {
    const dog = leading();
    const { brain } = dog;
    at(dog, 4, 0, COMFORT + 0.1);
    expect(brain.intent.action).toBe('watch');
    // Between the two distances it stays as it is, whichever that was.
    at(dog, 4, 0, RESUME + 0.1);
    expect(brain.intent.action).toBe('watch');
    at(dog, 4, 0, RESUME - 0.1);
    expect(brain.intent).toMatchObject({ action: 'go', ...ROUTE[0] });
    at(dog, 4, 0, COMFORT - 0.1);
    expect(brain.intent.action).toBe('go');
  });

  it('neither tires nor is caught nor shaken off, and waits at the end until it is called off', () => {
    const dog = leading();
    const { brain, log, run, hide, show } = dog;
    const transitions = log.length;
    show(CATCH_DISTANCE - 0.01);
    run(1);
    hide();
    run(DOG_AI_CONFIG.sightMemory + 1);
    show(3);
    run(VANG.fleeDuration + 1);
    expect(log).toHaveLength(transitions);

    at(dog, 7.6, 0, 3);
    at(dog, 8, 7.7, 3);
    at(dog, 0.3, 8, 3);
    expect(brain.intent.action).toBe('watch');
    run(5);
    expect(brain.state).toBe('FLEE_PLAYER');

    brain.callOff();
    expect(log.at(-1)).toBe('FLEE_PLAYER>COOLDOWN:called-off');
    // It has had its run: the player next to it does not make it bolt again.
    show(1);
    run(VANG.cooldownDuration - 0.1);
    expect(brain.state).toBe('COOLDOWN');
  });

  it('skips a marker it cannot get to', () => {
    const dog = leading();
    dog.self.travel = 'blocked';
    dog.step();
    expect(dog.brain.intent).toMatchObject({ action: 'go', ...ROUTE[1] });
  });

  it('takes a route only while it runs away, and forgets it afterwards', () => {
    const idle = setup({ reaction: 'flee' });
    idle.brain.leadAlong(ROUTE);
    idle.brain.callOff();
    expect([idle.brain.state, idle.log]).toEqual(['IDLE', []]);

    // Without a route there is nothing to call off.
    const free = fleeing();
    free.brain.callOff();
    expect(free.brain.state).toBe('FLEE_PLAYER');

    // Sent home in the middle of a route, it bolts again as any dog would, and picks its own way.
    const dog = leading();
    dog.brain.releasePlayer();
    expect(dog.log.at(-1)).toBe('FLEE_PLAYER>RETURN_HOME:player-safe');
    dog.step();
    expect(dog.log.at(-1)).toBe('RETURN_HOME>FLEE_PLAYER:provoked');
    dog.step();
    expect(dog.terrain.retreatCalls).toBeGreaterThan(0);
  });
});

describe('a dog that guards a yard', () => {
  const GATE = { x: 8, z: 0 };
  /** One with a duty, at home, that has not been told to do anything yet. */
  function guarding(overrides: Partial<DogProfile> = {}) {
    const dog = setup(overrides);
    const duty = createDuty();
    dog.brain.duty = duty;
    return { ...dog, duty };
  }

  it('goes by its ears: whoever is near is no reason to bark, until it is teased', () => {
    const { brain, log, show, run, until } = guarding();
    show(1.5);
    run(2);
    expect(brain.state).toBe('IDLE');
    expect(brain.tease(1.5, 0)).toBe(true);
    until('CHASE_PLAYER');
    expect(log).toEqual(['IDLE>BARK_REACT:teased', 'BARK_REACT>CHASE_PLAYER:provoked']);
  });

  it('forgets whom it was staring at when it goes on duty, and does not bark at them', () => {
    const { brain, show, step } = setup();
    show(3);
    step();
    expect(brain.state).toBe('NOTICE_PLAYER');
    brain.duty = createDuty();
    step();
    expect(brain.state).toBe('IDLE');
  });

  it('pricks up its ears at a sound, looks there, and does as before once all is quiet', () => {
    const { brain, duty, step, run, log } = guarding();
    duty.heeds = { x: -4, z: 2 };
    step();
    expect([brain.state, brain.canBeTeased]).toEqual(['LISTEN', true]);
    expect(brain.intent).toMatchObject({ action: 'watch', x: -4, z: 2 });
    expect(brain.focus).toEqual({ x: -4, z: 2 });
    run(3);
    duty.heeds = null;
    step();
    expect(log).toEqual(['IDLE>LISTEN:heard', 'LISTEN>IDLE:lost-interest']);
    expect(brain.focus).toBeNull();
  });

  it('trots to its place at the gate for the fish and looks at whoever has it', () => {
    const { brain, duty, self, step, run, log } = guarding();
    duty.begs = GATE;
    Object.assign(duty.fish, { x: 11, z: 1 });
    step();
    expect(brain.state).toBe('BEG');
    expect(brain.intent).toMatchObject({ action: 'go', ...GATE });
    expect(brain.intent.speed).toBeGreaterThan(VANG.walkSpeed);
    self.travel = 'moving';
    [self.x, self.z] = [GATE.x - 0.2, GATE.z];
    step();
    expect(brain.intent).toMatchObject({ action: 'watch', x: 11, z: 1 });
    // Pushed about a little it stays, and it does not come when it is pushed: it is there.
    self.x = GATE.x - 0.8;
    step();
    expect(brain.intent.action).toBe('watch');
    self.x = GATE.x - 1.2;
    step();
    expect(brain.intent.action).toBe('go');
    run(1);

    // A sound takes its mind off that for a moment, but not for longer.
    duty.heeds = { x: 0, z: 0 };
    step();
    expect(brain.state).toBe('LISTEN');
    duty.heeds = null;
    step();
    expect(brain.state).toBe('BEG');
    // No fish any more: it strolls home, in no hurry.
    duty.begs = null;
    step();
    expect(log.at(-1)).toBe('BEG>RETURN_HOME:lost-interest');
    expect(brain.intent).toMatchObject({ action: 'go', ...HOME, speed: VANG.walkSpeed });
    // There is fish after all.
    duty.begs = GATE;
    step();
    expect(brain.state).toBe('BEG');
  });

  it('runs a child off up to the hedge, never right up to it, and goes home', () => {
    const { brain, duty, self, step, run, log } = guarding();
    duty.quarry = { x: 5, z: 0 };
    step();
    expect([brain.state, brain.canBeTeased, brain.intent.action]).toEqual([
      'SEE_OFF',
      false,
      'watch',
    ]);
    run(DUTY.seesOff.bark + 0.1);
    expect(brain.intent).toMatchObject({ action: 'go', x: 5, standOff: DUTY.seesOff.behind });
    self.x = 5 - DUTY.seesOff.behind + 0.1;
    step();
    expect(brain.intent.action).toBe('watch');
    duty.quarry = null;
    step();
    expect(log.at(-1)).toBe('SEE_OFF>RETURN_HOME:seen-off');

    // And not for ever either.
    const other = guarding();
    other.duty.quarry = { x: 5, z: 0 };
    expect(other.until('SEE_OFF')).toBeLessThan(0.1);
    expect(other.until('RETURN_HOME')).toBeCloseTo(DUTY.seesOff.longest, 1);
  });

  it('eats what it is given, is content for a while, and a friend of everybody', () => {
    const { brain, self, show, step, run, until, log } = setup();
    brain.treat({ x: 3, z: 0 }, { x: 3.6, z: 0 }, 60);
    step();
    expect([brain.state, brain.canBeTeased]).toEqual(['EAT', false]);
    expect(brain.intent).toMatchObject({ action: 'go', x: 3 });
    self.travel = 'arrived';
    step();
    self.travel = 'idle';
    expect(brain.intent).toMatchObject({ action: 'watch', x: 3.6 });
    expect(until('IDLE')).toBeCloseTo(DUTY.eats.lasts, 1);
    expect(log).toEqual(['IDLE>EAT:treated', 'EAT>IDLE:fed']);
    show(1.5);
    run(8);
    expect([brain.state, brain.content]).toEqual(['IDLE', true]);
    until('NOTICE_PLAYER', 80);
    expect(brain.content).toBe(false);
  });

  it('is up and eats as soon as it has nothing else to do, but not for ever', () => {
    const busy = chasing();
    busy.brain.treat({ x: 3, z: 0 }, { x: 3.6, z: 0 }, 60);
    busy.brain.releasePlayer();
    busy.step();
    expect(busy.log.slice(-2)).toEqual([
      'CHASE_PLAYER>RETURN_HOME:player-safe',
      'RETURN_HOME>EAT:treated',
    ]);
    busy.self.travel = 'blocked';
    busy.step();
    busy.step();
    expect(busy.log.at(-1)).toBe('EAT>IDLE:fed');
  });

  it('lets one of its pack have the player by the shorts, sits down and watches', () => {
    const { brain, senses, log, show, step, run } = chasing();
    brain.duty = createDuty();
    show(6);
    senses.held = true;
    run(0.2);
    expect(brain.state).toBe('CHASE_PLAYER');
    show(2);
    step();
    expect(log.at(-1)).toBe('CHASE_PLAYER>COOLDOWN:caught');

    // Too far away to have seen it: it is over all the same.
    const late = chasing();
    late.brain.duty = createDuty();
    late.show(6);
    late.senses.held = true;
    late.step();
    late.senses.held = false;
    late.step();
    expect(late.log.at(-1)).toBe('CHASE_PLAYER>COOLDOWN:caught');
  });

  it('stays in bed if it lies about all day, and goes back there first', () => {
    const { brain, duty, self, run, step, log } = guarding();
    duty.lies = true;
    run(30);
    expect(log).toEqual([]);
    self.x = VANG.homeRadius + 2;
    step();
    expect(brain.state).toBe('WANDER');
    expect(brain.intent).toMatchObject({ action: 'go', ...HOME });
  });

  it('does not flinch when another window begins to think for it', () => {
    for (const state of ['BEG', 'LISTEN', 'EAT', 'COOLDOWN'] as const) {
      const { brain, senses } = setup();
      const mood = { state, trophy: false, loose: true, ran: false, spent: false };
      brain.mirror(DT, mood, senses);
      brain.awake();
      expect(brain.state).toBe(state);
    }
    const { brain, senses } = setup();
    brain.mirror(DT, { ...SEEING_OFF }, senses);
    brain.awake();
    expect(brain.state).toBe('RETURN_HOME');
  });

  it('forgets the fish and the sounds with its duty', () => {
    const { brain, duty, step, log } = guarding();
    duty.begs = GATE;
    step();
    brain.duty = null;
    step();
    expect(log.at(-1)).toBe('BEG>RETURN_HOME:lost-interest');
  });
});

const SEEING_OFF = {
  state: 'SEE_OFF',
  trophy: false,
  loose: false,
  ran: false,
  spent: false,
} as const;

describe('the state machine as a whole', () => {
  const FUZZ_ROUTE = [
    { x: 4, z: 0 },
    { x: -4, z: 3 },
  ];

  /** A minute of a player who appears, vanishes and comes and goes at random. */
  const fuzz = (seed: number, reaction: 'chase' | 'flee', guards = false) => {
    const random = createRandom(seed);
    const dog = setup({ reaction }, { random: createRandom(seed + 1) });
    const [duty, spot] = [createDuty(), { x: 3, z: 2 }];
    const now = (share: number): typeof spot | null => (random() < share ? spot : null);
    const { brain, senses, self } = dog;
    const dwell: number[] = [];
    let entered = 0;
    let seen = dog.log.length;
    for (let stepIndex = 0; stepIndex < 60 * 240; stepIndex += 1) {
      if (random() < 0.02) senses.visible = random() < 0.7;
      if (random() < 0.02) senses.distance = random() * 14;
      if (random() < 0.01) senses.reachable = random() < 0.8;
      if (random() < 0.01) senses.held = random() < 0.2;
      if (random() < 0.03) {
        self.travel = (['moving', 'moving', 'arrived', 'blocked'] as const)[
          Math.floor(random() * 4)
        ] as TravelStatus;
      }
      // A dog that holds on is rarely seen, and has to be let go of now and then all the same.
      if (random() < (brain.state === 'TUG' ? 0.004 : 0.001)) brain.releasePlayer();
      if (random() < 0.004) brain.tease(senses.playerX, 0);
      if (random() < 0.01) brain.leadAlong(FUZZ_ROUTE);
      if (random() < 0.004) brain.callOff();
      if (random() < 0.012) brain.inspect(self.x + 2, 1);
      if (guards) {
        if (random() < 0.004) brain.duty = brain.duty ? null : duty;
        if (random() < 0.01) duty.begs = now(0.5);
        if (random() < 0.02) duty.heeds = now(0.3);
        if (random() < 0.01) duty.quarry = now(0.2);
        if (random() < 0.002) duty.lies = !duty.lies;
        if (random() < 0.002) brain.treat(spot, spot, 20);
      }
      // Anywhere on its home ground, and beyond its leash once in a while.
      self.x = random() < 0.002 ? 17 : (random() - 0.5) * 20;
      senses.playerX = self.x + senses.distance;
      dog.step();
      if (dog.log.length > seen) {
        dwell.push((stepIndex - entered) * DT);
        entered = stepIndex;
        seen = dog.log.length;
      }
    }
    return { log: dog.log, dwell };
  };

  it('only ever takes the listed transitions, and takes every one of them', () => {
    const taken = new Set<string>();
    for (let seed = 1; seed <= 24; seed += 1) {
      for (const reaction of ['chase', 'flee'] as const) {
        for (const guards of [false, true])
          for (const { log } of [fuzz(seed, reaction, guards)])
            for (const entry of log) taken.add(entry.split(':')[0] ?? '');
      }
    }
    const listed = DOG_STATES.flatMap((from) => DOG_TRANSITIONS[from].map((to) => `${from}>${to}`));
    expect([...taken].sort()).toEqual([...listed].sort());
  });

  it('reaches every state from IDLE and leads back to it from every state', () => {
    const reachable = (from: DogState): Set<DogState> => {
      const found = new Set<DogState>([from]);
      for (const state of found) for (const next of DOG_TRANSITIONS[state]) found.add(next);
      return found;
    };
    expect([...reachable('IDLE')].sort()).toEqual([...DOG_STATES].sort());
    for (const state of DOG_STATES) expect(reachable(state).has('IDLE'), state).toBe(true);
  });

  it('does the same thing again for the same random source', () => {
    expect(fuzz(7, 'chase')).toEqual(fuzz(7, 'chase'));
    expect(fuzz(7, 'chase').log).not.toEqual(fuzz(8, 'chase').log);
  });

  it.each([
    ['the detection radius', VANG.detectionRadius],
    ['the trigger radius', VANG.triggerRadius],
    ['the radius at which it loses sight', VANG.loseSightRadius],
    ['catching distance', CATCH_DISTANCE],
  ])('does not flip between states while the player hovers at %s', (_name, radius) => {
    for (const reaction of ['chase', 'flee'] as const) {
      const { brain, self, log, show, hide, step } = setup({ reaction });
      const visits: Record<string, number> = {};
      for (let stepIndex = 0; stepIndex < 60 * 120; stepIndex += 1) {
        // Just inside and just outside on alternate steps, and blinking in and out of view.
        show(radius + (stepIndex % 2 === 0 ? 0.05 : -0.05));
        if (stepIndex % 7 === 0) hide();
        self.travel = brain.state === 'RETURN_HOME' && brain.stateTime > 1 ? 'arrived' : 'moving';
        step();
      }
      for (const entry of log) visits[entry] = (visits[entry] ?? 0) + 1;
      // Two minutes: no transition happens more often than once every two seconds on average.
      expect(Math.max(0, ...Object.values(visits)), `${reaction}: ${log.join(' ')}`).toBeLessThan(
        60,
      );
      expect(log.length).toBeLessThan(240);
    }
  });
});
