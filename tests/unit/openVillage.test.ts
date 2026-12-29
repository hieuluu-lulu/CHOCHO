import { describe, expect, it } from 'vitest';
import { PROTOCOL } from '../../shared/protocol';
import { DAY_LENGTH, PHRASE_COUNT, SEAT_COUNT } from '../../shared/village';
import { decentName, PLAIN_NAME } from '../../src/net/decentName';
import { seatOf } from '../../src/data/company';
import { PHRASES } from '../../src/data/phrases';
import { RoomClient } from '../../src/net/RoomClient';
import { createHall, FakeWindow, reportWith } from './fakeRoom';
import { createWires } from './fakeWires';

const NAMES = Array.from({ length: SEAT_COUNT }, (_, index) => `Bạn ${String(index)}`);

function village() {
  const { hall, clock, wait } = createHall();
  const stroll = (name: string, address = 'here'): FakeWindow =>
    new FakeWindow(hall, address)
      .say({ type: 'stroll', protocol: PROTOCOL, name })
      .say({ type: 'away', away: false });
  return { hall, clock, wait, stroll };
}

describe('xóm chung', () => {
  it('has whoever wants to go there meet whoever is there, without a code', () => {
    const { hall, stroll } = village();
    const [ti, na] = [stroll('Tí'), stroll('Na', 'elsewhere')];
    expect(hall.rooms).toBe(1);
    expect(na.welcome).toMatchObject({ open: true, code: ti.welcome.code, seat: 1 });
    expect(na.welcome.members.map(({ name }) => name)).toEqual(['Tí', 'Na']);
    expect(ti.news()).toContainEqual({
      type: 'member',
      member: { seat: 1, name: 'Na', away: true, puppy: '' },
    });
  });

  it('keeps apart from the rooms of friends, which nobody comes into by chance', () => {
    const { hall, stroll } = village();
    const host = new FakeWindow(hall).create('Tí');
    expect(host.welcome).toMatchObject({ open: false, clock: null });
    const na = stroll('Na');
    expect(na.welcome.code).not.toBe(host.welcome.code);
    expect(hall.rooms).toBe(2);
  });

  it('has room for sixty-four, and opens another one for the next', () => {
    const { hall, stroll } = village();
    const everybody = NAMES.map((name) => stroll(name));
    expect(everybody.map(({ welcome }) => welcome.seat)).toEqual(NAMES.map((_, seat) => seat));
    expect(hall.rooms).toBe(1);
    const late = stroll('Trễ');
    expect(late.welcome.seat).toBe(0);
    expect(hall.rooms).toBe(2);
  });

  it('leads to where most people play, and not to where they have all gone for tea', () => {
    const { stroll } = village();
    const everybody = NAMES.map((name) => stroll(name));
    const other = stroll('Trễ');
    // Two leave the full one, and all but one of the others are in the menu.
    for (const window of everybody.slice(0, 2)) window.say({ type: 'leave' });
    for (const window of everybody.slice(3)) window.say({ type: 'away', away: true });
    stroll('Na');
    const second = stroll('Bi');
    expect(second.welcome.code).not.toBe(other.welcome.code);
    for (const window of everybody.slice(2)) window.say({ type: 'away', away: true });
    const third = stroll('Mận');
    expect([other.welcome.code, second.welcome.code]).toContain(third.welcome.code);
  });

  it('can be joined by its code as well, so that friends end up in the same one', () => {
    const { hall, stroll } = village();
    const ti = stroll('Tí');
    const na = new FakeWindow(hall).join(ti.welcome.code, 'Na');
    expect(na.welcome).toMatchObject({ open: true, code: ti.welcome.code });
  });

  it('passes on ready-made lines, and nothing in anybody’s own words', () => {
    const { stroll } = village();
    const [ti, na] = [stroll('Tí'), stroll('Na')];
    na.news();
    ti.say({ type: 'say', text: 'số điện thoại của bạn là gì' });
    expect(na.news()).toEqual([]);
    ti.say({ type: 'phrase', phrase: 2 });
    expect(na.news()).toEqual([{ type: 'phrased', seat: 0, phrase: 2 }]);
    // Whoever says it ten times in a row is heard no more than somebody who types.
    for (let index = 0; index < 10; index += 1) ti.say({ type: 'phrase', phrase: 3 });
    expect(na.news().length).toBeLessThan(5);
    ti.babble(JSON.stringify({ type: 'phrase', phrase: PHRASE_COUNT }));
    expect(na.news()).toEqual([]);
  });

  it('has a day of its own, that nobody’s sleep hurries on', () => {
    const { stroll, wait } = village();
    const ti = stroll('Tí');
    wait(30);
    const na = stroll('Na');
    expect(ti.welcome.clock).toBeCloseTo(100);
    expect(na.welcome.clock).toBeCloseTo(130);
    wait(DAY_LENGTH);
    expect(stroll('Bi').welcome.clock).toBeCloseTo(130);
  });

  it('tells those far away less often how somebody looks', () => {
    const { hall, stroll } = village();
    const [ti, near, inView, beyond] = [stroll('Tí'), stroll('A'), stroll('B'), stroll('C')];
    near.say({ type: 'report', report: reportWith({ x: 10 }) });
    inView.say({ type: 'report', report: reportWith({ x: 50 }) });
    beyond.say({ type: 'report', report: reportWith({ x: 200 }) });
    ti.say({ type: 'report', report: reportWith() });
    hall.tick(1);
    for (const window of [near, inView, beyond]) window.news();
    for (let time = 1; time <= 60; time += 1)
      ti.say({ type: 'report', report: reportWith({ time }) });
    expect(near.news()).toHaveLength(60);
    expect(inView.news()).toHaveLength(30);
    expect(beyond.news()).toHaveLength(10);
  });

  it('gives the place of whoever has been in a menu for long to others, and ends their game', () => {
    const { stroll, wait } = village();
    const [ti, na] = [stroll('Tí'), stroll('Na')];
    for (const window of [ti, na]) window.say({ type: 'hide', act: 'call', by: 0, whom: null });
    na.news();
    ti.say({ type: 'away', away: true });
    wait(25);
    const told = na.news().filter((message) => message.type === 'hiding');
    expect(told.at(-1)?.game?.players.map(({ who }) => who)).toEqual([1]);
    expect(ti.closed).toBe(false);
    wait(600);
    expect(ti.closed).toBe(true);
    expect(na.news()).toContainEqual({ type: 'left', seat: 0 });
    // In a room of friends nobody loses their place over a long dinner.
    const { hall, wait: later } = createHall();
    const host = new FakeWindow(hall).create('Tí');
    later(3000);
    expect(host.closed).toBe(false);
  });
});

describe('the names that strangers read', () => {
  it('stay as they are', () => {
    const usual = ['Tí', 'Cu Bin', 'Bé Đậu', 'Lớn Tồng Ngồng', 'Long', 'Các Bạn', 'Tèo 2012'];
    // Without their accents and spaces there would be something in each of these.
    const unlucky = ['Ngọc Hoa', 'Lộc Hồ', 'Bửu Cường', 'Hani Gạo', 'Mẹ Mây', 'Cúc', 'Bích Thảo'];
    for (const name of [...usual, ...unlucky]) expect(decentName(name)).toBe(name);
  });

  it('are plain ones for whoever has a rude one, or one to be reached by', () => {
    const rude = ['địt', 'ĐM Tèo', 'f u c k', 'Fuuuck', 'sh1t', 'óc chó', 'Thằng Óc  Chó', 'ditme'];
    for (const name of [...rude, '0912345678', 'zalo 0912 345'])
      expect(decentName(name)).toBe(PLAIN_NAME);
    const { stroll } = village();
    expect(stroll('ĐM Tèo').welcome.members[0]?.name).toBe(PLAIN_NAME);
    expect(stroll('vcl').welcome.members[1]?.name).toBe(`${PLAIN_NAME} 2`);
  });
});

describe('sixty-four places', () => {
  it('each have a number of their own, and the first sixteen a colour and a spot as well', () => {
    const everybody = Array.from({ length: SEAT_COUNT }, (_, seat) => seatOf(seat));
    const numbers = everybody.map(({ number }) => number);
    expect(new Set(numbers).size).toBe(SEAT_COUNT);
    expect(Math.max(...numbers)).toBeLessThan(100);
    const seats = everybody.slice(0, 16);
    expect(new Set(seats.map(({ color }) => color)).size).toBe(16);
    expect(everybody[16]).toMatchObject({ color: seats[0]?.color, side: seats[0]?.side });
    expect(new Set(seats.map(({ side, back }) => `${String(side)} ${String(back)}`)).size).toBe(16);
    const parked = seats.map(({ parking }) => parking).sort((one, two) => one - two);
    parked.slice(1).forEach((place, index) => {
      expect(place - (parked[index] ?? 0)).toBeGreaterThan(0.8);
    });
  });
});

describe('the window of somebody in xóm chung', () => {
  const words = PHRASES.map(({ id }) => id);

  it('knows where it is, what time it is, and what is said there', async () => {
    const { hall } = createHall();
    const { open } = createWires(hall);
    const [ti, na] = [new RoomClient(open, words), new RoomClient(open, words)];
    expect([ti.open, ti.clock]).toEqual([false, null]);
    expect(await ti.stroll('Tí')).toBe(true);
    expect(await na.stroll('Na')).toBe(true);
    expect(na.getSnapshot()).toMatchObject({ phase: 'together', open: true });
    expect(na.open).toBe(true);
    expect(na.clock).toBeGreaterThanOrEqual(100);
    expect(ti.phrase(1)).toBe(true);
    expect(ti.said?.text).toBe('dogs');
    expect(na.friends[0]?.said?.text).toBe('dogs');
    expect(na.getSnapshot().lines).toMatchObject([{ name: 'Tí', text: 'dogs', me: false }]);
    expect(ti.phrase(99)).toBe(false);
    na.leave();
    expect([na.open, na.clock, na.phrase(0)]).toEqual([false, null, false]);
  });

  it('has words for all that can be said', () => {
    expect(PHRASES).toHaveLength(PHRASE_COUNT);
  });
});
