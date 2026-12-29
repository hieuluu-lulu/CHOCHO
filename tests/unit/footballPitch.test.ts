import { Vector3 } from 'three';
import { describe, expect, it } from 'vitest';
import { BOM, NO, TEO, type MatchSide } from '../../shared/footballMatch';
import { FAN_KIDS, FANS_CONFIG, FOOTBALL_CONFIG } from '../../src/data/football';
import { Fielder } from '../../src/game/pastimes/football/Fielder';
import { Football } from '../../src/game/pastimes/football/Football';
import { aimPass, mateAhead } from '../../src/game/pastimes/football/kicks';
import { Pitch, type PitchEvent } from '../../src/game/pastimes/football/Pitch';
import { TouchlineFans } from '../../src/game/pastimes/football/TouchlineFans';
import { Hush } from '../../src/game/systems/Hush';
import { createRandom } from '../../src/utils/createRandom';
import { DT, FIELD, Runner } from './pitchPlay';

/** The field with so many people on it, for whom the test says where they stand. */
function field(...people: readonly (readonly [side: MatchSide, x: number, z: number])[]) {
  const heard: PitchEvent[] = [];
  const pitch = new Pitch(FIELD, [], createRandom(3), (event) => heard.push(event));
  pitch.practice = false;
  pitch.teo = null;
  pitch.kickOff();
  pitch.start();
  const all = people.map(([side, x, z], who) => {
    const one = new Fielder(who, side);
    one.see({ x, y: 0, z }, side === 0 ? 0 : Math.PI, 0);
    return one;
  });
  pitch.people = all;
  const run = (seconds: number, each: () => void = () => undefined): void => {
    for (let time = 0; time < seconds; time += DT) {
      each();
      pitch.settle(DT);
      pitch.play(DT);
    }
  };
  return { pitch, all, heard, run };
}

describe('a pass', () => {
  it('means the mate whom one looks at, and nobody behind one’s back', () => {
    const mate = (x: number, z: number) => ({ x, z, facing: 0, speed: 0 });
    const [left, right, behind] = [mate(-3, -4), mate(3, -4), mate(0, 5)];
    const from = { x: 0, z: 0 };
    expect(mateAhead([left, right, behind], from, 0.5)).toBe(left);
    expect(mateAhead([left, right, behind], from, -0.5)).toBe(right);
    expect(mateAhead([behind], from, 0)).toBeNull();
    // The nearer one of two in the same direction.
    const far = mate(-6, -8);
    expect(mateAhead([far, left], from, 0.6)).toBe(left);
  });

  it.each([
    [0, 'one who stands there'],
    [3.5, 'one who runs across'],
  ])('gets low to somebody at %f m/s: %s', (speed) => {
    const { pitch } = field();
    const mate = { x: 3, z: -5, facing: Math.PI / 2, speed };
    pitch.ball.put(-2, 4);
    const flies = aimPass(pitch.ball.position, mate, new Vector3());
    pitch.ball.velocity.copy(flies);
    let [nearest, highest] = [Infinity, 0];
    for (let time = 0; time < 3; time += DT) {
      pitch.ball.update(DT);
      mate.x -= speed * DT;
      const { x, y, z } = pitch.ball.position;
      nearest = Math.min(nearest, Math.hypot(x - mate.x, z - mate.z));
      highest = Math.max(highest, y);
    }
    expect(nearest).toBeLessThan(FOOTBALL_CONFIG.touch);
    expect(highest).toBeLessThan(0.45);
  });

  it('is brought down by the mate it is meant for', () => {
    const { pitch, all, run } = field([0, 0, 3], [0, 3, -3], [1, -4.5, -4]);
    const [me] = all;
    if (!me) throw new Error('Nobody there');
    pitch.give(0);
    me.facing = Math.atan2(-3, 6);
    pitch.want(me, 'pass');
    run(2.5);
    expect(pitch.holder).toBe(1);
  });

  it('goes to Nô for whoever plays alone, and he throws it out to them again', () => {
    const player = new Runner();
    const heard: string[] = [];
    const game = new Football(FIELD, [], createRandom(4), (event) => heard.push(event));
    player.position.set(0, 0, 5);
    game.update(DT, player);
    game.interact(player);
    const run = (seconds: number): void => {
      for (let time = 0; time < seconds; time += DT) game.update(DT, player);
    };
    for (let time = 0; time < 10 && game.action !== 'kick'; time += DT) game.update(DT, player);
    // He has the ball, far from Tèo, and his own goal before him.
    player.position.set(2, 0, 4);
    player.facing = Math.PI;
    [game.striker.x, game.striker.z] = [-4, -7];
    game.ball.put(2, 4.5);
    game.pitch.give(0);
    run(0.1);
    expect([game.action, game.other]).toEqual(['kick', 'passBall']);
    game.interactOther(player);
    for (let time = 0; time < 2 && game.pitch.holder !== NO; time += DT) game.update(DT, player);
    expect(game.pitch.holder).toBe(NO);
    expect(heard).not.toContain('conceded');
  });
});

describe('the ball among many', () => {
  it('is kicked at the goal of the others, from either side', () => {
    for (const side of [0, 1] as const) {
      const { pitch, all, run } = field([side, 0.5, side === 0 ? -5 : 5]);
      const [me] = all;
      if (!me) throw new Error('Nobody there');
      pitch.give(0);
      // He looks past it, but near enough.
      me.facing = (side === 0 ? 0 : Math.PI) + 0.5;
      pitch.want(me, 'kick');
      run(0.05);
      const { position, velocity } = pitch.ball;
      const goal = pitch.goalOf(side === 0 ? 1 : 0);
      const at = position.x + (velocity.x / velocity.z) * (goal.z - position.z);
      expect(Math.abs(at - goal.x)).toBeLessThan(1.6);
      expect(Math.sign(velocity.z)).toBe(side === 0 ? -1 : 1);
    }
  });

  it('can be taken off somebody by the others, and not by their own mates', () => {
    const { pitch, run } = field([0, 0, 0], [0, 0.6, -0.6]);
    pitch.give(0);
    run(3);
    expect(pitch.holder).toBe(0);
    const other = field([0, 0, 0], [1, 0.4, -0.7]);
    other.pitch.give(0);
    other.run(FOOTBALL_CONFIG.steal.person * 0.8);
    expect(other.pitch.holder).toBe(0);
    other.run(0.5);
    expect(other.pitch.holder).toBe(1);
  });

  it('counts eight on the field, two in the goals, and Tèo only where he is needed', () => {
    const rows = Array.from({ length: 8 }, (_, index) => {
      const side: MatchSide = index % 2 === 0 ? 0 : 1;
      return [side, (index - 3.5) * 1.2, side === 0 ? 3 : -3] as const;
    });
    const { pitch, run, all } = field(...rows);
    expect([0, 1, 2, 7].map((who) => pitch.sideOf(who))).toEqual([0, 1, 0, 1]);
    expect([TEO, BOM, NO].map((who) => pitch.sideOf(who))).toEqual([null, 1, 0]);
    // All run after it at once: somebody has it, and it stays in the field.
    run(10, () => {
      for (const one of all) {
        const [dx, dz] = [pitch.ball.position.x - one.x, pitch.ball.position.z - one.z];
        const length = Math.max(Math.hypot(dx, dz), 1e-6);
        const step = Math.min(4 * DT, length);
        one.see(
          { x: one.x + (dx / length) * step, y: 0, z: one.z + (dz / length) * step },
          Math.atan2(-dx, -dz),
          4,
        );
      }
    });
    expect(pitch.last ?? pitch.holder).not.toBeNull();
    expect(Math.abs(pitch.ball.position.x)).toBeLessThan(FIELD.halfWidth + 1.8);
  });
});

describe('the children beside the field', () => {
  const stands = FAN_KIDS.map((_, index) => ({ x: 7, z: index - 2, yaw: Math.PI / 2 }));

  it('follow the ball with their eyes, jump at a goal, and calm down again', () => {
    const fans = new TouchlineFans(stands, new Hush(), null);
    const run = (seconds: number, ball: { x: number; z: number } | null): void => {
      for (let time = 0; time < seconds; time += DT) fans.step(DT, false, ball);
    };
    run(1, null);
    fans.rejoice();
    expect(fans.kids.map(({ mood }) => mood)).toEqual(['idle', 'idle', 'idle', 'idle']);
    run(4, { x: 0, z: -9 });
    const [first] = fans.kids;
    if (!first) throw new Error('Nobody there');
    const towards = Math.atan2(first.body.x - 0, first.body.z + 9);
    expect(Math.abs(first.body.facing - towards)).toBeLessThan(0.05);
    fans.rejoice();
    expect(fans.kids.every(({ mood }) => mood === 'joy')).toBe(true);
    run(FANS_CONFIG.joy + 1, { x: 0, z: 0 });
    expect(fans.kids.every(({ mood }) => mood === 'watch')).toBe(true);
    run(1, null);
    expect(fans.kids.every(({ mood }) => mood === 'idle')).toBe(true);
    for (const { body, home } of fans.kids) expect(body.awayFrom(home.x, home.z)).toBeLessThan(0.1);
  });
});
