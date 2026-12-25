import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { GRACE_TIME } from '../../shared/protocol';
import { NO_COMPANY } from '../../src/net/CompanyView';
import { RoomClient, type OpenWire } from '../../src/net/RoomClient';
import { createHall, reportWith } from './fakeRoom';
import { createWires } from './fakeWires';

beforeEach(() => {
  vi.useFakeTimers();
});
afterEach(() => {
  vi.useRealTimers();
});

function setup() {
  const { hall, wait } = createHall();
  const wires = createWires(hall);
  const [host, guest] = [new RoomClient(wires.open), new RoomClient(wires.open)];
  const codeOf = (client: RoomClient): string => client.getSnapshot().code ?? '';
  /** Both are in one room, and play. */
  const meet = async (): Promise<string> => {
    expect(await host.create('Tí')).toBe(true);
    expect(await guest.join(codeOf(host), 'Na')).toBe(true);
    host.setAway(false);
    guest.setAway(false);
    return codeOf(host);
  };
  return { hall, wait, wires, host, guest, codeOf, meet };
}

describe('RoomClient', () => {
  it('is alone until it is asked to go somewhere', () => {
    const { host, wires } = setup();
    expect(host.getSnapshot()).toBe(NO_COMPANY);
    expect([host.seat, host.friends.length, wires.count]).toEqual([null, 0, 0]);
    // Nobody to tell, and no reason to fail.
    host.report(reportWith());
    host.setAway(false);
    host.leave();
    expect(host.getSnapshot()).toBe(NO_COMPANY);
  });

  it('opens a room, and tells the UI who is in it as they come, pause and go', async () => {
    const { host, guest, codeOf } = setup();
    const phases: string[] = [];
    host.subscribe(() => phases.push(host.getSnapshot().phase));
    await host.create('Tí');
    expect(phases).toEqual(['knocking', 'together']);
    expect(host.getSnapshot()).toMatchObject({
      members: [{ seat: 0, name: 'Tí', me: true, away: true }],
      news: null,
      problem: null,
    });

    await guest.join(codeOf(host), 'Na');
    guest.setAway(false);
    expect(host.getSnapshot()).toMatchObject({
      members: [
        { name: 'Tí', me: true },
        { seat: 1, name: 'Na', me: false, away: false },
      ],
      news: { id: 1, kind: 'came', name: 'Na' },
    });
    // To Na, Tí is not news: Tí was there first.
    expect(guest.getSnapshot()).toMatchObject({
      news: null,
      members: [{ me: false }, { me: true }],
    });
    expect(guest.seat).toBe(1);

    guest.setAway(true);
    expect(host.friends[0]?.away).toBe(true);
    guest.leave();
    expect(host.getSnapshot()).toMatchObject({ news: { id: 2, kind: 'left', name: 'Na' } });
    expect(host.friends).toEqual([]);
    expect(guest.getSnapshot()).toBe(NO_COMPANY);
  });

  it('hands the reports of the others to their tracks', async () => {
    const { host, guest, meet } = setup();
    await meet();
    const [friend] = host.friends;
    expect(friend?.track.known).toBe(false);
    guest.report(reportWith({ time: 1, x: 5 }));
    expect(friend?.track.known).toBe(true);
    friend?.track.advance(0.1);
    expect(friend?.track.motion.x).toBe(5);
    // They are the same friend for as long as they are here, whatever is told about them.
    guest.setAway(true);
    expect(host.friends[0]).toBe(friend);
    expect(guest.friends[0]?.track.known).toBe(false);
  });

  it('says why it did not get in, and tries again when asked', async () => {
    const { host, guest, wires, codeOf } = setup();
    expect(await guest.join('ZZZZZ', 'Na')).toBe(false);
    expect(guest.getSnapshot()).toEqual({ ...NO_COMPANY, problem: 'no-room' });
    wires.reach(false);
    expect(await guest.join('ZZZZZ', 'Na')).toBe(false);
    expect(guest.getSnapshot().problem).toBe('unreachable');
    wires.reach(true);
    await host.create('Tí');
    expect(await guest.join(codeOf(host), 'Na')).toBe(true);
    expect(guest.getSnapshot()).toMatchObject({ phase: 'together', problem: null });
  });

  it('gives up on a server that never answers, and on an address that is none', async () => {
    let closed = 0;
    const deaf: OpenWire = ({ opened }) => {
      queueMicrotask(opened);
      return { ready: true, backlog: 0, send: () => undefined, close: () => (closed += 1) };
    };
    const client = new RoomClient(deaf);
    const inside = client.create('Tí');
    await vi.advanceTimersByTimeAsync(7000);
    expect(await inside).toBe(false);
    expect([client.getSnapshot().problem, closed]).toEqual(['unreachable', 1]);

    const broken = new RoomClient(() => {
      throw new SyntaxError('Not an address');
    });
    expect(await broken.create('Tí')).toBe(false);
    expect(broken.getSnapshot().problem).toBe('unreachable');
  });

  it('asks a server that sleeps until it is awake, for as long as it has the patience', async () => {
    const { wires } = setup();
    wires.reach(false);
    const client = new RoomClient(wires.open, 60_000);
    let inside: boolean | null = null;
    void client.create('Tí').then((is) => (inside = is));
    await vi.advanceTimersByTimeAsync(40_000);
    expect([inside, client.getSnapshot().phase]).toEqual([null, 'knocking']);
    wires.reach(true);
    await vi.advanceTimersByTimeAsync(4000);
    expect([inside, client.getSnapshot().phase]).toEqual([true, 'together']);
    // A room that does not exist is an answer, and no reason to go on asking.
    expect(await client.join('ZZZZZ', 'Tí')).toBe(false);

    wires.reach(false);
    const tried = client.create('Tí');
    await vi.advanceTimersByTimeAsync(70_000);
    expect(await tried).toBe(false);
    expect(client.getSnapshot().problem).toBe('unreachable');
    // Whoever does not want to wait goes back, and nothing goes on behind their back.
    const given = client.create('Tí');
    client.leave();
    expect(await given).toBe(false);
    const { count } = wires;
    await vi.advanceTimersByTimeAsync(20_000);
    expect(wires.count).toBe(count);
  });

  it('forgets the way it was on when it is sent elsewhere, or home', async () => {
    const { host, guest, codeOf, wires } = setup();
    await host.create('Tí');
    const first = guest.join(codeOf(host), 'Na');
    guest.leave();
    expect(await first).toBe(false);
    expect(guest.getSnapshot()).toBe(NO_COMPANY);
    const second = guest.create('Na');
    const third = guest.join(codeOf(host), 'Na');
    expect(await second).toBe(false);
    expect(await third).toBe(true);
    expect(wires.count).toBe(2);
  });

  it('mends a broken connection: same room, same place, while the game goes on', async () => {
    const { host, guest, wires, meet } = setup();
    const code = await meet();
    guest.report(reportWith({ time: 1, x: 5 }));
    const [friend] = host.friends;
    wires.breakAll();
    expect(host.getSnapshot()).toMatchObject({ phase: 'astray', code });
    // Reports into the void do no harm.
    host.report(reportWith({ time: 2 }));
    await vi.advanceTimersByTimeAsync(3000);
    for (const client of [host, guest]) {
      expect(client.getSnapshot()).toMatchObject({ phase: 'together', code });
      expect(client.friends).toHaveLength(1);
      expect(client.friends[0]?.away).toBe(false);
    }
    expect([host.seat, guest.seat]).toEqual([0, 1]);
    // Nobody came and nobody left, as far as anybody can tell.
    expect(host.getSnapshot().news?.id).toBe(1);
    expect(host.friends[0]).toBe(friend);
    guest.report(reportWith({ time: 3, x: 9 }));
    friend?.track.advance(1);
    expect(friend?.track.motion.x).toBe(9);
  });

  it('goes on alone once the place is given up, or the room is gone', async () => {
    const { host, guest, wires, meet, wait } = setup();
    await meet();
    wires.reach(false);
    wires.breakAll();
    await vi.advanceTimersByTimeAsync((GRACE_TIME + 6) * 1000);
    expect(host.getSnapshot()).toEqual({ ...NO_COMPANY, problem: 'lost' });
    expect([host.seat, host.friends.length, wires.count]).toEqual([null, 0, 0]);

    // A server that started anew knows nobody any more.
    wires.reach(true);
    await meet();
    wires.breakAll();
    wait(GRACE_TIME + 1);
    await vi.advanceTimersByTimeAsync(1000);
    expect(guest.getSnapshot()).toEqual({ ...NO_COMPANY, problem: 'lost' });
    // Nothing goes on in the background.
    expect(vi.getTimerCount()).toBe(0);
  });
});
