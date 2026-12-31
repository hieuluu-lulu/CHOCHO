// @vitest-environment jsdom
import { describe, expect, it } from 'vitest';
import { PROTOCOL } from '../../shared/protocol';
import { HEIST_RULES, isHelper, type HeistRequest } from '../../shared/sandalHeist';
import { YARD_DOGS } from '../../src/data/dogs';
import { HEIST_CONFIG as CONFIG } from '../../src/data/heist';
import type { Spot } from '../../src/game/navigation/Spot';
import type { Fellow } from '../../src/game/pastimes/group/Fellow';
import type { HeistRoom } from '../../src/game/pastimes/heist/HeistTable';
import { HEIST_PLACE as place } from '../../src/game/world/countryside/dogYardLayout';
import { RoomClient } from '../../src/net/RoomClient';
import { createHall } from './fakeRoom';
import { createWires } from './fakeWires';
import type { FakePack } from './heistField';
import { heistField, lureWell, STEP, type Field } from './heistField';
import { playAlone } from './playAlone';

const NAMES = ['Tí', 'Na', 'Sáu'];
const { hole, lure, lookout, basket, heap, meeting } = place;
const HEAP = heap[5] ?? hole.inside;

interface Window extends ReturnType<typeof heistField<FakePack>> {
  readonly room: RoomClient;
  readonly name: string;
  /** What this window has asked the room for. */
  readonly asked: HeistRequest[];
}

const at = <T>(list: readonly T[], index: number): T => {
  const one = list[index];
  if (one === undefined) throw new Error(`No ${String(index)}`);
  return one;
};

/** So many windows in one room, each with its player, its own three dogs, and the others in sight. */
async function windowsOf(count: number) {
  const { hall, clock } = createHall();
  const wires = createWires(hall);
  const windows: Window[] = [];
  const enter = async (name: string): Promise<Window> => {
    const room = new RoomClient(wires.open);
    const code = windows[0]?.room.getSnapshot().code;
    const isIn = await (code ? room.join(code, name) : room.create(name));
    if (!isIn) throw new Error(`${name} is not let in`);
    room.setAway(false);
    const asked: HeistRequest[] = [];
    const heard: HeistRoom = {
      get heist() {
        return room.heist;
      },
      askHeist: (request) => {
        asked.push(request);
        room.askHeist(request);
      },
    };
    const field = heistField({
      ...{ seed: windows.length + 1, room: heard, seat: () => room.seat, name },
      fellows: () =>
        windows.flatMap((one): Fellow[] =>
          one === window || one.room.seat === null
            ? []
            : [{ seat: one.room.seat, name: one.name, feet: one.player.position, yaw: 0 }],
        ),
    });
    const window: Window = Object.defineProperties(
      { room, name, asked } as unknown as Window,
      Object.getOwnPropertyDescriptors(field),
    );
    windows.push(window);
    return window;
  };
  for (const name of NAMES.slice(0, count)) await enter(name);
  const step = (): void => {
    clock.now += STEP;
    hall.tick(STEP);
    for (const window of windows) window.step();
  };
  const run = (seconds: number, each: () => void = () => undefined): void => {
    for (let time = 0; time < seconds; time += STEP) {
      each();
      step();
    }
  };
  const until = (what: string, so: () => boolean, limit = 30, each?: () => void): void => {
    for (let time = 0; !so(); time += STEP) {
      if (time > limit) throw new Error(`Never happened: ${what}`);
      each?.();
      step();
    }
  };
  const put = (window: Window, { x, z }: Spot): void => {
    window.go([]);
    window.player.position.set(x, 0, z);
  };
  /** Those want to play, each at their post, and the round begins. */
  const begin = (posts: readonly Spot[]): void => {
    step();
    for (const window of windows.slice(0, posts.length)) window.press();
    until('to their posts', () => at(windows, 0).phase === 'ready', HEIST_RULES.gather + 1);
    posts.forEach((post, index) => {
      put(at(windows, index), post);
    });
    until('it begins', () => at(windows, 0).phase === 'heist', HEIST_RULES.ready + 1);
    step();
  };
  /** There and back again for two pairs. */
  const fetch = (window: Window): void => {
    put(window, HEAP);
    step();
    for (let pair = 0; pair < HEIST_RULES.arms; pair += 1) {
      window.press();
      run(HEIST_RULES.take + 2 * STEP);
    }
    put(window, basket);
    run(2 * STEP);
  };
  const leave = (window: Window): void => {
    window.room.leave();
    windows.splice(windows.indexOf(window), 1);
  };
  return { windows, enter, step, run, until, put, begin, fetch, leave };
}

const playerOf = ({ heist }: Field, who: number) =>
  heist.state?.players.find((player) => player.who === who);
const calm = ({ pack }: Window): void => {
  for (const dog of YARD_DOGS) pack.told.set(dog, 'asleep');
};

describe('lấy lại dép in a room', () => {
  it('has three share the work, and tells the dogs of it once in every window', async () => {
    // Older windows would not know the game.
    expect(PROTOCOL).toBeGreaterThanOrEqual(15);
    const { windows, run, until, begin, fetch } = await windowsOf(3);
    const [ti, na, sau] = [at(windows, 0), at(windows, 1), at(windows, 2)];
    begin([meeting, lure, lookout]);
    const roles = (window: Window) => window.heist.state?.players.map(({ role }) => role);
    for (const window of windows) {
      calm(window);
      expect(roles(window)).toEqual(['sneaks', 'lures', 'watches']);
      // With so many of them the children stand by, and nobody does anything for them.
      expect(window.heist.state?.players.some(({ who }) => isHelper(who))).toBe(false);
      expect(window.heist.scene).toMatchObject({ round: 1, plays: true, thieves: [] });
    }
    const luring = (): void => {
      if (na.heist.appetite < CONFIG.wants.khoang) na.press();
    };
    run(3, luring);
    for (const { heist } of windows) {
      expect(heist.appetite).toBeCloseTo(na.heist.appetite, 1);
      expect(heist.scene?.lurer).toMatchObject({ x: lure.x, z: lure.z });
    }
    sau.press();
    run(0.2);
    expect(windows.map(({ pack }) => pack.whistles)).toMatchObject(
      windows.map(() => [{ x: lookout.x, z: lookout.z }]),
    );
    // In the yard one wants to know who has whistled; on the bricks one knows.
    expect([ti.heist.line, ti.heist.subject]).toEqual(['warned', 'Sáu']);
    expect(sau.heist.line).toBe('whistled');
    na.press();
    fetch(ti);
    expect(windows.map(({ basket: pairs }) => pairs)).toEqual([2, 2, 2]);
    expect([ti.heist.line, na.heist.line, na.heist.subject]).toEqual(['dropped', 'brought', 'Tí']);
    const points = [0, 1, 2].map((who) => playerOf(ti, who)?.points);
    expect(points).toEqual([4, 2, 2]);
    const { kids } = na.heist.crew;
    expect(kids.some(({ mood }) => mood === 'joy')).toBe(true);
    until(
      'it is full',
      () => ti.phase === 'gather',
      60,
      () => {
        fetch(ti);
      },
    );
    run(1);
    for (const { heist, pack, heard } of windows) {
      expect([heist.line, pack.treats.length, pack.whistles.length]).toEqual(['full', 1, 1]);
      expect(heard.filter((event) => event === 'won')).toHaveLength(1);
    }
    for (const { asked } of windows) expect(asked.some(({ by }) => isHelper(by))).toBe(false);
  });

  it('has the dogs come out in the window of whoever has teased them, and in no other', async () => {
    const { windows, run, until, begin, put } = await windowsOf(2);
    const [ti, na] = [at(windows, 0), at(windows, 1)];
    begin([lure, HEAP]);
    until(
      'one too many',
      () => (ti.heist.state?.bolts.count ?? 0) > 0,
      12,
      () => {
        ti.press();
      },
    );
    run(0.1);
    expect([ti.pack.bolts.length, na.pack.bolts.length]).toEqual([1, 0]);
    expect([ti.heist.line, na.heist.line]).toEqual(['bolted', 'bolted']);
    expect([ti.heist.hunted, na.heist.hunted]).toEqual([true, false]);

    // What a dog does to one of them is theirs; the other one hears of it, and both go on.
    calm(na);
    na.pack.doubt = 0;
    ti.pack.onAlarm('player', 'Cộc');
    ti.pack.onBite();
    run(0.1);
    expect(na.heist.state).toMatchObject({ alarms: { by: 0 }, bites: { count: 1, by: 0 } });
    expect([na.heist.line, na.heist.subject]).toEqual(['gotOne', 'Tí']);
    expect(windows.map(({ heist }) => heist.plays)).toEqual([true, true]);
    put(ti, meeting);
    run(1);
    expect(playerOf(na, 0)?.role).toBe('sneaks');
  });

  it('tells whoever comes late how it stands, and nothing of what is over', async () => {
    const { windows, enter, run, until, begin, fetch, put } = await windowsOf(2);
    const [ti, na] = [at(windows, 0), at(windows, 1)];
    begin([meeting, lookout]);
    calm(ti);
    na.press();
    fetch(ti);
    const sau = await enter('Sáu');
    run(0.5);
    expect([sau.pack.whistles, sau.heist.action, sau.heist.line]).toEqual([
      ...[[], 'joinHeist', 'called'],
    ]);
    sau.press();
    run(0.5);
    // They wait for the next round, may look on, and are nobody's thief.
    expect([playerOf(ti, 2)?.role, sau.heist.line, sau.heist.post]).toEqual([
      ...['waits', 'nextRound', null],
    ]);
    expect([sau.heist.action, sau.heist.other]).toEqual([null, 'leaveHeist']);
    expect(sau.heist.scene).toMatchObject({ round: 1, plays: false });
    expect(sau.heist.state?.basket).toHaveLength(2);
    put(sau, lookout);
    run(HEIST_RULES.whistle);
    expect(playerOf(ti, 2)?.role).toBe('waits');
    na.press();
    run(0.2);
    // From now on they hear what everybody hears.
    expect(sau.pack.whistles).toHaveLength(1);
    until(
      'it is full',
      () => ti.phase === 'gather',
      60,
      () => {
        fetch(ti);
      },
    );
    for (const window of windows) window.press();
    until('the next round', () => ti.phase === 'ready', 2);
    expect(playerOf(ti, 2)?.role).toBe('sneaks');
    expect(ti.heist.state?.goal).toBe(HEIST_RULES.goal.first + 2 * HEIST_RULES.goal.each);
  });

  it('goes on without whoever leaves, or has left the yard', async () => {
    const { windows, run, begin, fetch, leave, put } = await windowsOf(3);
    const [ti, na, sau] = [at(windows, 0), at(windows, 1), at(windows, 2)];
    begin([HEAP, HEAP, lookout]);
    for (const window of windows) calm(window);
    ti.press();
    run(1);
    const [taken] = playerOf(na, 0)?.load ?? [];
    expect(taken).toBeDefined();
    leave(ti);
    run(0.2);
    // What they had in their arms lies there again.
    expect(na.heist.state?.players.map(({ who }) => who)).toEqual([1, 2]);
    expect(na.heist.state?.players.every(({ load }) => load.length === 0)).toBe(true);
    fetch(na);
    expect(sau.basket).toBe(2);
    put(sau, { x: place.ground.maxX + CONFIG.outside.far + 1, z: meeting.z });
    run(0.2);
    expect([sau.heist.active, na.phase]).toEqual([false, 'heist']);
    // The last of them goes on alone, as they are: no children come running in the middle of it.
    expect(na.heist.state?.players).toHaveLength(1);
    fetch(na);
    expect(na.basket).toBe(4);
    leave(na);
    run(0.2);
    expect(sau.heist.state).toBeNull();
  });

  it('has only the window of whoever is alone think for the children', async () => {
    const { windows, run, until } = await windowsOf(2);
    const [ti, na] = [at(windows, 0), at(windows, 1)];
    run(0.1);
    ti.press();
    until('to their posts', () => ti.phase === 'ready', HEIST_RULES.gather + 1);
    until('it begins', () => ti.phase === 'heist', HEIST_RULES.ready + 1);
    const luring = (): void => {
      lureWell(ti);
    };
    let thieves = 0;
    until(
      'something is brought',
      () => ti.basket > 0,
      90,
      () => {
        luring();
        thieves = Math.max(thieves, ti.heist.crew.thieves.length);
        expect(na.heist.scene?.thieves).toEqual([]);
      },
    );
    expect(thieves).toBeGreaterThan(0);
    expect(ti.asked.some(({ act, by }) => act === 'take' && isHelper(by))).toBe(true);
    // Na sees them at it, near enough, and asks for nothing.
    expect(na.asked).toEqual([]);
    expect(na.basket).toBe(ti.basket);
    const kids = na.heist.crew.kids.map(({ mood, walks }) => walks || mood !== 'idle');
    expect(kids).toContain(true);
  });
});

describe('lấy lại dép with the dogs of the village', () => {
  it('goes on with one of them after the player, and is no other game for that', () => {
    const DT = 1 / 60;
    const game = playAlone(meeting);
    const { run, hud, ask, read, until, progress, towards } = game;
    run(0.4);
    expect(hud().prompt?.action).toBe('callHeist');
    run(DT, { interactPressed: true });
    until('it begins', () => ask('heist.phase') === 'heist', HEIST_RULES.ready + 2);
    const before = progress.getSnapshot().score;
    // In by the gate and straight at them, at a run, and never mind the sandals.
    const inside = { x: place.yard.maxX - 2, z: lure.z };
    const way = [lure, inside, place.dogs.coc];
    until(
      'a dog is after them',
      () => /CHASE|TUG/.test(YARD_DOGS.map((id) => String(ask(`${id}.state`))).join()),
      40,
      () => {
        const [next] = way;
        // Close to them as they are, nobody can also tease them for the fun of it.
        expect(hud().prompt?.action).not.toBe('tease');
        if (!next) return {};
        if (Math.hypot(next.x - read('x'), next.z - read('z')) < 0.8) way.shift();
        return { ...towards(next.x, next.z), sprint: true };
      },
    );
    expect([ask('heist.phase'), read('heist.alarms') > 0]).toEqual(['heist', true]);
    expect(ask('encounter')).toBe('none');
    run(12, { ...towards(meeting.x, meeting.z), sprint: true });
    expect([ask('heist.phase'), read('heist.goal')]).toEqual(['heist', HEIST_RULES.goal.first]);
    expect(progress.getSnapshot().score).toBe(before);
  }, 60_000);
});
