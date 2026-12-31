import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { GRACE_TIME } from '../../shared/protocol';
import { NO_COMPANY } from '../../src/net/CompanyView';
import { RoomClient } from '../../src/net/RoomClient';
import type { OpenWire } from '../../src/net/Wire';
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

  it('keeps what friends have done for its animals until it is asked, but not without end', async () => {
    const { host, guest, meet, wait } = setup();
    await meet();
    expect(host.nextCare()).toBeNull();
    let told = 0;
    for (let time = 0; time < 40; time += 1) {
      wait(4);
      await vi.advanceTimersByTimeAsync(20);
      guest.care(0, time % 6);
      told += 1;
    }
    await vi.advanceTimersByTimeAsync(20);
    const heard: number[] = [];
    for (let done = host.nextCare(); done; done = host.nextCare()) heard.push(done.deed);
    // In the order in which it was done.
    expect(heard.slice(0, 7)).toEqual([0, 1, 2, 3, 4, 5, 0]);
    expect(heard.length).toBeLessThan(told);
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

  it('tells the others what the player calls their puppy, whenever they come', async () => {
    const { host, guest, codeOf } = setup();
    host.callPuppy('Bông');
    await host.create('Tí');
    await guest.join(codeOf(host), 'Na');
    const [tí] = guest.friends;
    expect([tí?.puppy, host.friends[0]?.puppy]).toEqual(['Bông', '']);
    host.callPuppy('Mít');
    guest.callPuppy('Sữa');
    // It is still the same friend, wherever they are drawn.
    expect(guest.friends[0]).toBe(tí);
    expect([tí?.puppy, host.friends[0]?.puppy]).toEqual(['Mít', 'Sữa']);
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

  it('gives up on whoever never answers, and says why there is no way', async () => {
    let closed = 0;
    const deaf: OpenWire = ({ opened }) => {
      queueMicrotask(opened);
      return { ready: true, backlog: 0, send: () => undefined, close: () => (closed += 1) };
    };
    const client = new RoomClient(deaf);
    const inside = client.create('Tí');
    await vi.advanceTimersByTimeAsync(46_000);
    expect(await inside).toBe(false);
    expect([client.getSnapshot().problem, closed]).toEqual(['unreachable', 1]);

    const walled = new RoomClient(({ closed: end }) => {
      queueMicrotask(() => {
        end('blocked');
      });
      return { ready: false, backlog: 0, send: () => undefined, close: () => undefined };
    });
    expect(await walled.join('ABCDE', 'Tí')).toBe(false);
    expect(walled.getSnapshot().problem).toBe('blocked');

    const broken = new RoomClient(() => {
      throw new Error('No way to connect at all');
    });
    expect(await broken.create('Tí')).toBe(false);
    expect(broken.getSnapshot().problem).toBe('unreachable');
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

    // A room that was opened anew knows nobody any more.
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
