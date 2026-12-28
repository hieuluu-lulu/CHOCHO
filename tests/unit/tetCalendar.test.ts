import { describe, expect, it } from 'vitest';
import { tetOn } from '../../src/data/tet';
import { julianDay, lunarNewYear, lunarYearName } from '../../src/utils/lunarNewYear';

describe('when Tết is', () => {
  it.each([
    [2024, 2, 10, 'Giáp Thìn'],
    [2025, 1, 29, 'Ất Tỵ'],
    [2026, 2, 17, 'Bính Ngọ'],
    [2027, 2, 6, 'Đinh Mùi'],
    [2028, 1, 26, 'Mậu Thân'],
    // A day before the Chinese new year, for the moon is new just before midnight in Vietnam.
    [2030, 2, 2, 'Canh Tuất'],
    [2007, 2, 17, 'Đinh Hợi'],
    [1985, 1, 21, 'Ất Sửu'],
  ])('is known for %i', (year, month, day, name) => {
    expect(lunarNewYear(year).first).toBe(julianDay(year, month, day));
    expect(lunarYearName(year)).toBe(name);
  });

  it('lasts from the day of the kitchen gods until the pole is taken down', () => {
    const on = (month: number, day: number): boolean =>
      tetOn(new Date(2027, month - 1, day), 'auto').on;
    // The last month of Bính Ngọ has 29 days: its twenty-third is the 30th of January.
    expect([on(1, 29), on(1, 30), on(2, 6), on(2, 12), on(2, 13)]).toEqual([
      ...[false, true, true, true, false],
    ]);
  });

  it('can be had at any time, and left out; it looks forward to the next year', () => {
    const today = new Date(2026, 11, 28);
    expect(tetOn(today, 'auto')).toEqual({ on: false, year: 2027 });
    expect(tetOn(today, 'on')).toEqual({ on: true, year: 2027 });
    expect(tetOn(new Date(2027, 1, 7), 'off')).toEqual({ on: false, year: 2027 });
    expect(tetOn(new Date(2027, 1, 13), 'on').year).toBe(2028);
  });
});
