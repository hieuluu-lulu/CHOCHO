import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  MESSAGE_LIMIT,
  readClientMessage,
  readServerMessage,
  writeMessage,
} from '../../shared/protocol';
import { cleanSaying, SAYING_LENGTH, SAYINGS } from '../../shared/saying';
import { SEAT_COUNT } from '../../shared/village';
import { RoomClient } from '../../src/net/RoomClient';
import { createHall, FakeWindow } from './fakeRoom';
import { createWires } from './fakeWires';

describe('what somebody says to the room', () => {
  it('is one plain line, of any language, and no longer than it may be', () => {
    expect(cleanSaying('  Ê,   ra đình\nchơi đi! ')).toBe('Ê, ra đình chơi đi!');
    expect(cleanSaying('\u202Echó\u0000 😀')).toBe('chó 😀');
    expect(cleanSaying(' \t\u200B')).toBe('');
    expect(Array.from(cleanSaying('ế'.repeat(SAYING_LENGTH + 20)))).toHaveLength(SAYING_LENGTH);
  });

  it('fits into a message, whatever is heaped onto its letters', () => {
    const heap = `😀${'\u0301'.repeat(40)}`.repeat(SAYING_LENGTH * 2);
    const text = cleanSaying(heap);
    const message = writeMessage({ type: 'said', seat: 3, text });
    expect(new TextEncoder().encode(message).length).toBeLessThan(MESSAGE_LIMIT);
    expect(readServerMessage(message)).toEqual({ type: 'said', seat: 3, text });
  });

  it('arrives cleaned at both ends, and is no message at all when nothing is left', () => {
    expect(readClientMessage(JSON.stringify({ type: 'say', text: ' chào \n nha ' }))).toEqual({
      type: 'say',
      text: 'chào nha',
    });
    expect(readClientMessage(JSON.stringify({ type: 'say', text: '  ' }))).toBeNull();
    expect(readClientMessage(JSON.stringify({ type: 'say', text: 7 }))).toBeNull();
    expect(
      readServerMessage(JSON.stringify({ type: 'said', seat: SEAT_COUNT, text: 'chào' })),
    ).toBeNull();
    expect(readServerMessage(JSON.stringify({ type: 'said', seat: 1 }))).toBeNull();
  });
});

describe('the server, when somebody talks', () => {
  function meet() {
    const { hall, clock } = createHall();
    const [ti, na, tu] = [new FakeWindow(hall), new FakeWindow(hall), new FakeWindow(hall)];
    ti.create('Tí');
    na.join(ti.welcome.code, 'Na');
    // Tư is in a room of their own.
    tu.create('Tư');
    for (const one of [ti, na, tu]) one.news();
    const said = (window: FakeWindow): string[] =>
      window.news().flatMap((message) => (message.type === 'said' ? [message.text] : []));
    return { ti, na, tu, clock, said };
  }

  it('tells the others in the room, with the place of whoever said it, and nobody else', () => {
    const { ti, na, tu } = meet();
    ti.say({ type: 'say', text: 'Na ơi, ra bến đò đi' });
    expect(na.news()).toEqual([{ type: 'said', seat: 0, text: 'Na ơi, ra bến đò đi' }]);
    expect(ti.news()).toEqual([]);
    expect(tu.news()).toEqual([]);
  });

  it('listens to nobody who is in no room', () => {
    const { hall } = createHall();
    const stranger = new FakeWindow(hall);
    stranger.say({ type: 'say', text: 'có ai không' });
    expect(stranger.told).toEqual([]);
  });

  it('lets a few things through at once, and then one every two seconds', () => {
    const { ti, na, clock, said } = meet();
    for (let count = 0; count < 12; count += 1)
      ti.say({ type: 'say', text: `câu ${String(count)}` });
    expect(said(na)).toHaveLength(SAYINGS.burst);
    clock.now += 1 / SAYINGS.rate + 0.1;
    ti.say({ type: 'say', text: 'giờ thì được' }).say({
      type: 'say',
      text: 'còn câu này thì chưa',
    });
    expect(said(na)).toEqual(['giờ thì được']);
    // Whoever talks too much is still in the room, and still seen.
    expect(ti.closed).toBe(false);
  });
});

describe('a window in a room, when somebody talks', () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });
  afterEach(() => {
    vi.useRealTimers();
  });

  async function meet() {
    const { hall, clock } = createHall();
    const wires = createWires(hall);
    const [host, guest] = [new RoomClient(wires.open), new RoomClient(wires.open)];
    await host.create('Tí');
    await guest.join(host.getSnapshot().code ?? '', 'Na');
    /** Time goes by, here and on the server. */
    const wait = (seconds: number): void => {
      vi.advanceTimersByTime(seconds * 1000);
      clock.now += seconds;
    };
    return { host, guest, wires, wait };
  }

  it('says nothing while it is alone, and nothing that is empty', async () => {
    const alone = new RoomClient(createWires(createHall().hall).open);
    expect(alone.say('có ai không')).toBe(false);
    const { host } = await meet();
    expect(host.say('  \n ')).toBe(false);
    expect(host.getSnapshot().lines).toEqual([]);
    expect(host.said).toBeNull();
  });

  it('writes down what everybody said, for the UI and for the scene', async () => {
    const { host, guest } = await meet();
    const told: number[] = [];
    guest.subscribe(() => told.push(guest.getSnapshot().lines.length));
    expect(host.say('  Na ơi   ra đình chơi ')).toBe(true);
    expect(guest.say('đợi tí')).toBe(true);

    const line = { seat: 0, name: 'Tí', text: 'Na ơi ra đình chơi' };
    expect(host.getSnapshot().lines).toEqual([
      { id: 1, ...line, me: true },
      { id: 2, seat: 1, name: 'Na', text: 'đợi tí', me: false },
    ]);
    expect(guest.getSnapshot().lines).toEqual([
      { id: 1, ...line, me: false },
      { id: 2, seat: 1, name: 'Na', text: 'đợi tí', me: true },
    ]);
    expect(told).toEqual([1, 2]);
    // The scene hangs it over their heads: every one is another one.
    expect(host.said).toEqual({ id: 1, text: 'Na ơi ra đình chơi' });
    expect(guest.friends[0]?.said).toEqual({ id: 1, text: 'Na ơi ra đình chơi' });
    expect(host.friends[0]?.said).toEqual({ id: 2, text: 'đợi tí' });
    host.say('ừ');
    expect(guest.friends[0]?.said).toEqual({ id: 3, text: 'ừ' });
  });

  it('holds back whoever talks faster than the server passes on, so that nothing is lost', async () => {
    const { host, guest, wait } = await meet();
    const sent = Array.from({ length: 10 }, (_, count) => host.say(`câu ${String(count)}`));
    const through = sent.filter(Boolean).length;
    expect(through).toBeGreaterThan(1);
    expect(through).toBeLessThan(SAYINGS.burst + 1);
    // Everything that this window believes it said has arrived.
    expect(guest.getSnapshot().lines).toHaveLength(through);
    wait(4);
    expect(host.say('giờ nói tiếp')).toBe(true);
    expect(guest.getSnapshot().lines.at(-1)?.text).toBe('giờ nói tiếp');
  });

  it('forgets what was said when the room is left, and keeps no more than the last of it', async () => {
    const { host, guest, wait } = await meet();
    for (let count = 0; count < 40; count += 1) {
      wait(5);
      host.say(`câu ${String(count)}`);
    }
    const { lines } = guest.getSnapshot();
    expect(lines).toHaveLength(30);
    expect([lines[0]?.text, lines.at(-1)?.text]).toEqual(['câu 10', 'câu 39']);
    guest.leave();
    expect(guest.getSnapshot().lines).toEqual([]);
    host.leave();
    expect(host.said).toBeNull();
  });

  it('says nothing while the connection is broken', async () => {
    const { host, wires } = await meet();
    wires.reach(false);
    wires.breakAll();
    expect(host.getSnapshot().phase).toBe('astray');
    expect(host.say('alo')).toBe(false);
    expect(host.getSnapshot().lines).toEqual([]);
  });
});
