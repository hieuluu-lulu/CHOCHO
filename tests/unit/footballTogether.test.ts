import { describe, expect, it } from 'vitest';
import { MATCH_RULES, TEO } from '../../shared/footballMatch';
import { PITCH_TABLE, writeFrame, type PitchRow } from '../../shared/pitch';
import { MESSAGE_LIMIT, readClientMessage, writeMessage } from '../../shared/protocol';
import { FOOTBALL_CONFIG } from '../../src/data/football';
import { FIELD, openField, type FieldWindow } from './pitchPlay';

/** A line of home internet to another one: so many seconds, one way. */
const LAG = 0.05;

/** Gets the ball, runs up to the goal that is theirs to shoot at, and shoots for its corners. */
function plays(speed: number): (window: FieldWindow) => void {
  let kicks = 0;
  return (window) => {
    const { state, me, runner, game, client } = window;
    if (state?.phase !== 'play' || me?.role !== 'plays') return;
    const goal = me.side === 0 ? FIELD.north : FIELD.south;
    if (game.pitch.holder !== client.seat) runner.run(window.ball.x, window.ball.z, speed);
    else if (Math.abs(runner.position.z - goal) > 6) runner.run(0, goal, speed);
    else {
      runner.facing = (goal < 0 ? 0 : Math.PI) + (kicks % 2 ? 1 : -1) * 0.45;
      const before = window.count('kick');
      game.interact(runner);
      if (window.count('kick') > before) kicks += 1;
    }
  };
}

const apart = (one: FieldWindow, other: FieldWindow): number =>
  one.game.pitch.ball.position.distanceTo(other.game.pitch.ball.position);

/** The windows by name: the first one keeps the room, and works out the ball. */
function pair({ windows }: { readonly windows: readonly FieldWindow[] }) {
  const [ti, na] = windows;
  if (!ti || !na) throw new Error('Nobody there');
  return { ti, na };
}

/** Puts the ball at somebody's feet in every window, as if they had got to it by themselves. */
async function withBall(count: number, holder: number, lag = LAG) {
  const field = await openField(count, () => lag);
  field.begin();
  const window = field.windows[holder];
  if (!window) throw new Error('Nobody there');
  window.act = () => {
    if (window.game.pitch.holder !== holder) window.runner.run(window.ball.x, window.ball.z, 5);
    else window.runner.horizontalSpeed = 0;
  };
  field.until('the ball is theirs', () =>
    field.windows.every(({ game }) => game.pitch.holder === holder),
  );
  window.act = () => {
    window.runner.horizontalSpeed = 0;
  };
  return { ...field, window };
}

describe('football in several windows', () => {
  it.each([2, 3])('has the ball in nearly the same place in all %d of them', async (count) => {
    const field = await openField(count, () => LAG);
    field.windows.forEach((window, index) => {
      window.act = plays(4.6 - index * 0.2);
    });
    field.begin();
    const [first, ...others] = field.windows;
    if (!first) throw new Error('Nobody there');
    const [loose, held, steps]: [number[], number[], number[]] = [[], [], []];
    const last = field.windows.map(({ ball }) => ball.clone());
    field.run(60, () => {
      field.windows.forEach((window, index) => {
        const before = last[index];
        if (!before) return;
        if (window.state?.phase === 'play') steps.push(window.ball.distanceTo(before));
        before.copy(window.ball);
      });
      if (!field.windows.every(({ state }) => state?.phase === 'play')) return;
      const { holder } = first.game.pitch;
      for (const other of others) {
        if (other.game.pitch.holder !== holder) continue;
        (holder === null ? loose : held).push(apart(first, other));
      }
    });
    const most = (all: number[], share: number): number =>
      [...all].sort((one, other) => one - other)[Math.ceil((all.length - 1) * share)] ?? 0;
    expect(loose.length).toBeGreaterThan(100);
    expect(most(loose, 0.5)).toBeLessThan(0.1);
    expect(most(loose, 0.95)).toBeLessThan(0.45);
    // A friend is drawn a moment late, and the ball is at their feet as they are drawn. (Farther
    // off only while somebody turns round, which these do in a single step.)
    expect(most(held, 0.5)).toBeLessThan(0.9);
    expect(most(held, 0.9)).toBeLessThan(1.7);
    // Whatever is corrected, nobody sees it jump: a hard shot goes a quarter of a meter in a step.
    expect(most(steps, 1)).toBeLessThan(0.65);
  });

  it('counts a goal once, for the same side in every window', async () => {
    const field = await openField(3, () => LAG);
    field.windows.forEach((window, index) => {
      window.act = plays(5 - index * 0.4);
    });
    field.begin();
    field.until(
      'it is over',
      () => field.windows.every(({ state }) => state?.phase === 'over'),
      400,
    );
    const [first, ...others] = field.windows.map(({ state }) => state);
    for (const other of others) expect(other).toEqual(first);
    const [reds = 0, blues = 0] = first?.score ?? [];
    expect(Math.max(reds, blues)).toBe(MATCH_RULES.goals);
    for (const window of field.windows) {
      const [ours, theirs] = window.me?.side === 0 ? [reds, blues] : [blues, reds];
      expect([window.count('goal'), window.count('conceded')]).toEqual([ours, theirs]);
      expect(window.count('won') + window.count('lost')).toBe(1);
    }
  });

  it('answers a kick at once in the window of whoever kicks, and all others follow', async () => {
    const { windows, window, run } = await withBall(2, 1);
    const { ti, na } = pair({ windows });
    expect(na.game.room?.runs).toBe(false);
    window.runner.facing = Math.PI;
    run(0.4);
    na.game.interact(na.runner);
    expect(na.game.pitch.holder).toBeNull();
    expect(na.game.pitch.ball.speed).toBeGreaterThan(10);
    // Nobody else has heard of it yet.
    expect(ti.game.pitch.holder).toBe(1);
    run(0.3);
    expect(ti.game.pitch.last).toBe(1);
    expect(apart(ti, na)).toBeLessThan(0.3);
    expect(ti.ball.distanceTo(na.ball)).toBeLessThan(0.45);
  });

  it('decides who has the ball where it is worked out, when two get to it at once', async () => {
    const field = await openField(2, () => 0.1);
    const { ti, na } = pair(field);
    for (const window of field.windows)
      window.act = ({ runner, ball }) => {
        runner.run(ball.x, ball.z, 5);
      };
    field.begin();
    field.until('somebody has it', () =>
      field.windows.some(({ game }) => game.pitch.holder !== null),
    );
    for (const window of field.windows)
      window.act = ({ runner }) => {
        runner.horizontalSpeed = 0;
      };
    field.run(0.25);
    expect(ti.game.pitch.holder).not.toBeNull();
    expect(na.game.pitch.holder).toBe(ti.game.pitch.holder);
  });

  it('lets somebody press the ball off somebody else', async () => {
    const { windows, run, until } = await withBall(2, 0);
    const { ti, na } = pair({ windows });
    na.act = ({ runner, ball }) => {
      if (na.game.pitch.holder !== 1) runner.run(ball.x, ball.z, 5);
    };
    const took = until('she has it', () => na.game.pitch.holder === 1, 6);
    expect(took).toBeGreaterThan(FOOTBALL_CONFIG.steal.person);
    na.act = ({ runner }) => {
      runner.run(5, -4, 5);
    };
    run(0.3);
    expect([ti.game.pitch.holder, na.game.pitch.holder]).toEqual([1, 1]);
    expect(na.distanceToBall()).toBeLessThan(1.3);
  });

  it('passes the ball to a mate, who has it at their feet', async () => {
    const field = await openField(3, () => LAG);
    field.begin();
    const [ti, ...others] = field.windows;
    // Of the two others, whoever has got there last is on the side of the first one.
    const tun = others.find(({ me }) => me?.side === ti?.me?.side);
    const na = others.find((one) => one !== tun);
    if (!ti || !na || !tun) throw new Error('Nobody there');
    const seat = tun.client.seat;
    // The other one keeps out of it, and so does Tèo, who is far from it by then.
    na.runner.position.set(5.4, 0, 8);
    tun.runner.position.set(-4.4, 0, 6.5);
    const still = ({ runner }: FieldWindow): void => {
      runner.horizontalSpeed = 0;
    };
    na.act = still;
    tun.act = still;
    ti.act = ({ runner, ball }) => {
      runner.run(ball.x, ball.z, 6.5);
    };
    field.until('the ball is his', () => ti.game.pitch.holder === 0);
    ti.act = ({ runner }) => {
      runner.facing = Math.atan2(4.4 + runner.position.x, runner.position.z - 6.5);
      runner.horizontalSpeed = 0;
    };
    field.run(0.1);
    expect(ti.game.other).toBe('passBall');
    ti.game.interactOther(ti.runner);
    field.until('it has got there', () => tun.game.pitch.holder === seat, 3);
    field.run(0.2);
    expect(field.windows.map(({ game }) => game.pitch.holder)).toEqual([seat, seat, seat]);
    expect(ti.game.line).toBe('support');
  });

  it('has Tèo play the ball to a mate of his who calls for it', async () => {
    const field = await openField(3, () => LAG);
    field.begin();
    const teo = field.windows[0]?.state?.players.find(({ who }) => who === TEO);
    const caller = field.windows.find(({ me }) => me?.side === teo?.side);
    if (!caller) throw new Error('He plays for nobody');
    const seat = caller.client.seat;
    // It is not the window that has the ball that calls; and nobody is near him, else he passes.
    expect(caller.game.room?.runs).toBe(false);
    for (const one of field.windows) {
      const goal = one.me?.side === 0 ? FIELD.south : FIELD.north;
      one.runner.position.set(one === caller ? 4.4 : -5, 0, one === caller ? 0 : goal * 0.9);
      one.act = ({ runner }) => {
        runner.horizontalSpeed = 0;
      };
    }
    field.until('he has it', () => caller.game.pitch.holder === TEO);
    expect([caller.game.line, caller.game.other]).toEqual(['support', 'callBall']);
    caller.game.interactOther(caller.runner);
    expect(caller.count('callBall')).toBe(1);
    field.until('they have it', () => caller.game.pitch.holder === seat, 2.5);
    field.run(0.2);
    expect(field.windows.map(({ game }) => game.pitch.holder)).toEqual([seat, seat, seat]);
  });

  it('goes on in the next window when the one that has the ball is put away', async () => {
    const { windows, window, run, until } = await withBall(3, 1);
    const [ti, na, tun] = windows;
    if (!ti || !na || !tun) throw new Error('Nobody there');
    window.runner.facing = Math.PI / 2;
    run(0.4);
    na.game.interactOther(na.runner);
    na.game.interact(na.runner);
    run(0.1);
    // In the middle of a shot somebody opens the menu of the window that works it out.
    ti.client.setAway(true);
    ti.paused = true;
    const before = na.ball.clone();
    const [was, jumps] = [na.ball.clone(), [] as number[]];
    run(1, () => {
      jumps.push(was.distanceTo(na.ball));
      was.copy(na.ball);
    });
    expect(na.game.room?.runs).toBe(true);
    expect(na.ball.distanceTo(before)).toBeGreaterThan(1);
    expect(Math.max(...jumps)).toBeLessThan(0.6);
    expect(apart(na, tun)).toBeLessThan(1.3);
    // Back again: now that one is told, like any other.
    ti.paused = false;
    ti.client.setAway(false);
    run(1);
    expect([ti, na, tun].map(({ game }) => game.room?.runs)).toEqual([false, true, false]);
    expect(apart(ti, na)).toBeLessThan(1.3);
    for (const one of [ti, na, tun]) one.act = plays(4.5);
    until(
      'a goal',
      () => [ti, na, tun].every(({ state }) => state?.score.includes(1) === true),
      120,
    );
  });

  it('replaces whoever quits by Tèo, and goes on', async () => {
    const field = await openField(2, () => LAG);
    field.begin();
    const { ti, na } = pair(field);
    expect(ti.state?.players.some(({ who }) => who === TEO)).toBe(false);
    na.act = ({ runner }) => {
      runner.run(30, 0, 6);
    };
    field.until('she is gone', () => na.me === null && ti.state?.players.length === 4);
    expect(na.game.active).toBe(false);
    expect(ti.state?.phase).toBe('play');
    expect(ti.state?.players.find(({ who }) => who === TEO)?.side).toBe(1);
    // Whoever is not in it still sees the ball, for as long as the field is in sight.
    na.act = () => undefined;
    na.runner.position.set(9, 0, 0);
    ti.act = plays(4.5);
    field.run(3);
    expect(na.game.active).toBe(false);
    expect(apart(ti, na)).toBeLessThan(1.6);
  });

  it('lets nobody leave with the ball', async () => {
    const { windows, window, run, until } = await withBall(2, 1);
    const { ti, na } = pair({ windows });
    window.act = ({ runner }) => {
      runner.run(30, 1, 6);
    };
    until('she is gone', () => na.me === null);
    run(1.5);
    for (const { game } of [ti, na]) {
      expect(game.pitch.holder).not.toBe(1);
      expect(game.pitch.ball.position.x).toBeLessThan(FIELD.halfWidth + 1.8);
    }
  });

  it('is played by somebody who is alone in the room, and not in the dark or in the rain', async () => {
    const field = await openField(1);
    const [ti] = field.windows;
    if (!ti) throw new Error('Nobody there');
    field.begin();
    expect(ti.state?.players.map(({ who }) => who)).toContain(TEO);
    ti.act = plays(5);
    field.until('a goal', () => ti.count('goal') > 0, 90);
    expect(ti.count('done')).toBeGreaterThan(0);
    // At dusk it is still played to its end, but no other one begins.
    ti.isOpen = false;
    field.run(1);
    expect(ti.game.active).toBe(true);
    field.until('it is over', () => ti.state === null, 400);
    expect(ti.game.active).toBe(false);
    field.run(1);
    expect(ti.game.deserted).toBe(true);
    ti.isOpen = true;
    field.until('they are back', () => !ti.game.deserted, 60);
    ti.act = () => undefined;
    ti.runner.position.set(0, 0, 4);
    field.begin();
    ti.hush.storm = true;
    field.run(0.3);
    expect([ti.game.active, ti.state]).toEqual([false, null]);
  });

  it('is told in small messages', async () => {
    const row = Object.fromEntries(PITCH_TABLE.fields.map((name) => [name, 1.123])) as PitchRow;
    Object.assign(row, {
      time: 98765.432,
      x: -61.123,
      z: 118.123,
      vx: -11.123,
      vz: -12.123,
      holder: 66,
      last: 66,
      flight: 12345,
    });
    for (const kid of ['teo', 'bom', 'no'] as const) {
      Object.assign(row, { [`${kid}Does`]: 15, [`${kid}Facing`]: -3.141, [`${kid}Speed`]: 3.456 });
    }
    const heard = new Map(Array.from({ length: 16 }, (_, seat) => [seat + 40, 123456]));
    const text = writeMessage({ type: 'pitch', frame: { row, heard } });
    expect(text.length).toBeLessThan(MESSAGE_LIMIT / 4);
    const read = readClientMessage(text);
    expect(read?.type === 'pitch' && writeFrame(read.frame)).toEqual(writeFrame({ row, heard }));
    // And in a match: what a window sends in all, with its reports, against what a room lets in.
    const field = await openField(2, () => LAG);
    for (const window of field.windows) window.act = plays(4.5);
    field.begin();
    const { sent } = field.wires;
    const before = { ...sent };
    field.run(20);
    expect(sent.longest).toBeLessThan(MESSAGE_LIMIT / 2);
    // Reports of both, and the ball; and each of those once more on its way back down.
    expect((sent.messages - before.messages) / 20).toBeLessThan(2 * (20 + 20 + 25));
  });

  it('reads nothing that is no frame, and no boot', () => {
    for (const text of [
      '{"type":"pitch"}',
      '{"type":"pitch","row":[1,2],"heard":[]}',
      '{"type":"boot"}',
      '{"type":"boot","row":[9,1,0,0,0,0,0,0,0]}',
      '{"type":"boot","row":[1,1,0,0,0,0,0,900,0]}',
      '{"type":"boot","row":[1,1,0,0,0,0,0,0]}',
    ])
      expect(readClientMessage(text), text).toBeNull();
    const row = PITCH_TABLE.write(PITCH_TABLE.create());
    const told = (heard: unknown): unknown =>
      readClientMessage(JSON.stringify({ type: 'pitch', row, heard }));
    expect(told([[1, 2]])).not.toBeNull();
    for (const heard of [
      null,
      [[1]],
      [[80, 1]],
      [[1, -1]],
      Array.from({ length: 17 }, () => [1, 1]),
    ])
      expect(told(heard)).toBeNull();
  });
});
