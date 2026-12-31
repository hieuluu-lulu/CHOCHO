import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { KEPT_COUNT, PHRASE_COUNT, SEAT_COUNT } from '../../shared/village';
import { NO_COMPANY } from '../../src/net/CompanyView';
import { friendsCode, numberOf, villageCode } from '../../src/net/numbers';
import { PeerRooms } from '../../src/net/PeerRooms';
import { RoomClient } from '../../src/net/RoomClient';
import { reportWith } from './fakeRoom';
import { createExchange } from './fakeSwitchboard';

beforeEach(() => {
  vi.useFakeTimers();
});
afterEach(() => {
  vi.useRealTimers();
});

const WORDS = Array.from({ length: PHRASE_COUNT }, (_, index) => `phrase ${String(index)}`);

function setup() {
  const exchange = createExchange();
  const everybody: RoomClient[] = [];
  const window = (): RoomClient => {
    const { open } = new PeerRooms(exchange.createSwitchboard());
    const client = new RoomClient(open, WORDS);
    client.setAway(false);
    everybody.push(client);
    return client;
  };
  /** Lets time pass until the player is in, or not. */
  const settle = async (way: Promise<boolean>): Promise<boolean> => {
    await vi.advanceTimersByTimeAsync(500);
    return way;
  };
  const codeOf = (client: RoomClient): string => client.getSnapshot().code ?? '';
  /** So many friends in one room, whoever opened it first. */
  const friends = async (count: number): Promise<[RoomClient, ...RoomClient[]]> => {
    const host = window();
    expect(await settle(host.create('Bạn 0'))).toBe(true);
    const others = Array.from({ length: count - 1 }, window);
    for (const [index, other] of others.entries())
      expect(await settle(other.join(codeOf(host), `Bạn ${String(index + 1)}`))).toBe(true);
    return [host, ...others];
  };
  const namesOf = (client: RoomClient): string[] =>
    client
      .getSnapshot()
      .members.map(({ name }) => name)
      .sort();
  const goHome = async (): Promise<void> => {
    for (const client of everybody) client.leave();
    await vi.advanceTimersByTimeAsync(2000);
  };
  return { exchange, window, settle, codeOf, friends, namesOf, goHome };
}

describe('codes and numbers', () => {
  it('keep the villages apart from the rooms of friends, and versions of strangers', () => {
    const codes = Array.from({ length: 40 }, (_, index) => villageCode(index));
    expect(new Set(codes).size).toBe(40);
    expect(codes.every((code) => /^XQ[A-Z2-9]{3}$/.test(code))).toBe(true);
    expect(numberOf('XQAAA')).toMatch(/^choc-cho-\d+-XQAAA$/);
    expect(numberOf('K7MWQ')).toBe('choc-cho-K7MWQ');
    // Picks X and Q first, and has to pick again.
    const picks = [20, 13, 0, 0, 0, 1, 2, 3, 4, 5];
    let next = 0;
    expect(friendsCode(() => picks[next++] ?? 0)).toBe('BCDEF');
  });
});

describe('rooms without a server', () => {
  it('are kept by whoever opens them, and are found by their code', async () => {
    const { exchange, friends, namesOf, codeOf, window, settle, goHome } = setup();
    const [host, na, bi] = await friends(3);
    expect([host.seat, na?.seat, bi?.seat]).toEqual([0, 1, 2]);
    for (const client of [host, na, bi])
      expect(client && namesOf(client)).toEqual(['Bạn 0', 'Bạn 1', 'Bạn 2']);
    expect([...exchange.numbers.keys()]).toEqual([numberOf(codeOf(host))]);

    // What one tells goes to the others, by way of whoever keeps the room.
    na?.report(reportWith({ time: 1, x: 7 }));
    na?.say('Chào mọi người');
    await vi.advanceTimersByTimeAsync(50);
    for (const client of [host, bi]) {
      const friend = client?.friends.find(({ seat }) => seat === 1);
      friend?.track.advance(1);
      expect(friend?.track.motion.x).toBe(7);
      expect(friend?.said?.text).toBe('Chào mọi người');
    }

    const lost = window();
    expect(await settle(lost.join('ZZZZZ', 'Mận'))).toBe(false);
    expect(lost.getSnapshot().problem).toBe('no-room');
    await goHome();
    expect(exchange.numbers.size).toBe(0);
    // Nothing goes on in the background.
    expect(vi.getTimerCount()).toBe(0);
  });

  it('have room for many more than a handful', async () => {
    const { friends, namesOf, goHome } = setup();
    const everybody = await friends(20);
    expect(everybody.map(({ seat }) => seat)).toEqual(everybody.map((_, seat) => seat));
    for (const client of everybody) expect(namesOf(client)).toHaveLength(20);
    await goHome();
  });

  it('tell whoever it is about what was done for their animals, whoever keeps the room', async () => {
    const { friends, goHome } = setup();
    const [host, na, bi] = await friends(3);
    if (!na || !bi) throw new Error('Nobody came');
    na.care(2, 1);
    na.care(0, 3);
    host.care(1, 4);
    await vi.advanceTimersByTimeAsync(50);
    expect([bi.nextCare(), bi.nextCare()]).toEqual([{ seat: 1, deed: 1 }, null]);
    expect([host.nextCare(), host.nextCare()]).toEqual([{ seat: 1, deed: 3 }, null]);
    expect([na.nextCare(), na.nextCare()]).toEqual([{ seat: 0, deed: 4 }, null]);
    // Whoever goes takes nothing along that nobody has asked for.
    host.care(1, 4);
    await vi.advanceTimersByTimeAsync(50);
    await goHome();
    expect(na.nextCare()).toBeNull();
  });

  it('go on when whoever keeps them leaves: one of the others does, and all find back', async () => {
    const { exchange, friends, codeOf, namesOf, window, settle, goHome } = setup();
    const [host, ...others] = await friends(5);
    const code = codeOf(host);
    exchange.state.calls = 0;
    host.leave();
    expect(host.getSnapshot()).toBe(NO_COMPANY);
    await vi.advanceTimersByTimeAsync(3000);
    // Each of the other three calls once: nobody asks for a place that is known to be gone.
    expect(exchange.state.calls).toBe(3);
    for (const client of others) {
      expect(client.getSnapshot()).toMatchObject({ phase: 'together', code, problem: null });
      expect(namesOf(client)).toEqual(['Bạn 1', 'Bạn 2', 'Bạn 3', 'Bạn 4']);
      // Nobody sees themselves as somebody else, or anybody twice.
      expect(client.friends).toHaveLength(3);
      expect(client.friends.some(({ seat }) => seat === client.seat)).toBe(false);
    }
    expect(others.map(({ seat }) => seat).sort()).toEqual([0, 1, 2, 3]);
    expect(exchange.numbers.size).toBe(1);
    // And the one who left can come back in, as a guest this time.
    expect(await settle(host.join(code, 'Bạn 0'))).toBe(true);
    expect(host.seat).toBe(4);
    // So does somebody new, by the old code.
    const mận = window();
    expect(await settle(mận.join(code, 'Mận'))).toBe(true);
    await goHome();
  });

  it('keep the place of somebody whose line breaks', async () => {
    const { exchange, friends, goHome } = setup();
    const [host, na] = await friends(2);
    exchange.breakAll();
    await vi.advanceTimersByTimeAsync(10);
    expect(na?.getSnapshot().phase).toBe('astray');
    expect(host.getSnapshot().phase).toBe('together');
    await vi.advanceTimersByTimeAsync(2000);
    expect(na?.getSnapshot().phase).toBe('together');
    expect([host.seat, na?.seat, host.friends.length]).toEqual([0, 1, 1]);
    await goHome();
  });

  it('meet again when the exchange has given their number to somebody else', async () => {
    const { exchange, friends, codeOf, namesOf, goHome } = setup();
    const [host, na] = await friends(2);
    const code = codeOf(host);
    exchange.lose(numberOf(code));
    await vi.advanceTimersByTimeAsync(3000);
    for (const client of [host, na])
      expect(client && [client.getSnapshot().phase, namesOf(client)]).toEqual([
        'together',
        ['Bạn 0', 'Bạn 1'],
      ]);
    expect(exchange.numbers.size).toBe(1);
    await goHome();
  });

  it('say what is in the way', async () => {
    const { exchange, friends, codeOf, window, settle, goHome } = setup();
    const [host] = await friends(1);
    const na = window();
    exchange.state.open = false;
    expect(await settle(na.join(codeOf(host), 'Na'))).toBe(false);
    expect(na.getSnapshot().problem).toBe('blocked');
    exchange.state.answers = false;
    expect(await settle(na.create('Na'))).toBe(false);
    expect(na.getSnapshot().problem).toBe('unreachable');
    // Without the exchange whoever is in a room stays there.
    expect(host.getSnapshot().phase).toBe('together');
    await goHome();
  });

  it('are opened for nobody who has gone back in the meantime', async () => {
    const { exchange, window, goHome } = setup();
    const ti = window();
    const way = ti.create('Tí');
    ti.leave();
    expect(await way).toBe(false);
    await vi.advanceTimersByTimeAsync(1000);
    expect([exchange.numbers.size, vi.getTimerCount()]).toEqual([0, 0]);
    await goHome();
  });
});

describe('xóm chung without a server', () => {
  it('is kept by the first, and by another one when they go', async () => {
    const { exchange, window, settle, namesOf, goHome } = setup();
    const [ti, na, bi] = [window(), window(), window()];
    for (const [client, name] of [
      [ti, 'Tí'],
      [na, 'Na'],
      [bi, 'Bi'],
    ] as const)
      expect(await settle(client.stroll(name))).toBe(true);
    expect(namesOf(bi)).toEqual(['Bi', 'Na', 'Tí']);
    expect(bi.getSnapshot()).toMatchObject({ open: true, code: villageCode(0) });
    const clock = bi.clock ?? 0;
    ti.leave();
    await vi.advanceTimersByTimeAsync(3000);
    expect([namesOf(na), namesOf(bi)]).toEqual([
      ['Bi', 'Na'],
      ['Bi', 'Na'],
    ]);
    expect(na.getSnapshot()).toMatchObject({ phase: 'together', open: true });
    // The sun does not jump because somebody has gone home.
    expect(Math.abs((bi.clock ?? 0) - clock - 3)).toBeLessThan(0.5);
    expect(exchange.numbers.size).toBe(1);
    await goHome();
  });

  it('has nobody look after the animals of strangers', async () => {
    const { window, settle, goHome } = setup();
    const [ti, na] = [window(), window()];
    for (const client of [ti, na]) expect(await settle(client.stroll('Tí'))).toBe(true);
    na.care(ti.seat ?? 0, 1);
    ti.care(na.seat ?? 1, 1);
    await vi.advanceTimersByTimeAsync(50);
    expect([ti.nextCare(), na.nextCare()]).toEqual([null, null]);
    await goHome();
  });

  it('is one village for all who come at the same moment', async () => {
    const { window, settle, namesOf, goHome } = setup();
    const everybody = Array.from({ length: 6 }, window);
    const ways = everybody.map((client, index) => client.stroll(`Bạn ${String(index)}`));
    await vi.advanceTimersByTimeAsync(1000);
    for (const way of ways) expect(await settle(way)).toBe(true);
    for (const client of everybody) expect(namesOf(client)).toHaveLength(6);
    await goHome();
  });

  it('opens another one when it is full, and turns nobody away', async () => {
    const { window, settle, goHome } = setup();
    const everybody = Array.from({ length: SEAT_COUNT + 2 }, window);
    for (const [index, client] of everybody.entries())
      expect(await settle(client.stroll(`Bạn ${String(index)}`))).toBe(true);
    const codes = everybody.map((client) => client.getSnapshot().code);
    expect(new Set(codes.slice(0, SEAT_COUNT))).toEqual(new Set([villageCode(0)]));
    expect(codes.slice(SEAT_COUNT)).toEqual([villageCode(1), villageCode(1)]);
    await goHome();
  });

  it('leads past somebody who cannot be reached', async () => {
    const { exchange, window, settle, goHome } = setup();
    const [ti, na] = [window(), window()];
    await settle(ti.stroll('Tí'));
    exchange.state.open = false;
    expect(await settle(na.stroll('Na'))).toBe(true);
    expect(na.getSnapshot().code).toBe(villageCode(1));
    await goHome();
  });

  it('believes no window that tells what strangers cannot say, or calls them names', async () => {
    let tell: (text: string) => void = () => undefined;
    const na = new RoomClient((events) => {
      tell = events.received;
      queueMicrotask(events.opened);
      return { ready: true, backlog: 0, send: () => undefined, close: () => undefined };
    }, WORDS);
    const inside = na.stroll('Na');
    await vi.advanceTimersByTimeAsync(10);
    const members = [
      { seat: 0, name: 'zalo0912345', away: false, puppy: '0912345678' },
      { seat: 1, name: 'Na', away: false, puppy: '' },
    ];
    const keepers = Array.from({ length: KEPT_COUNT }, () => 0);
    const place = { code: 'XQAAA', token: 'x', seat: 1, open: true, clock: 5 };
    tell(JSON.stringify({ type: 'welcome', ...place, members, keepers }));
    expect(await inside).toBe(true);
    expect(na.friends[0]?.name).not.toContain('0912');
    expect(na.friends[0]?.puppy).toBe('');
    tell(JSON.stringify({ type: 'said', seat: 0, text: 'số điện thoại của bạn là gì' }));
    expect(na.getSnapshot().lines).toEqual([]);
    na.leave();
  });
});
