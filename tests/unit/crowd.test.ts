import { describe, expect, it } from 'vitest';
import { REPORT_RATE } from '../../shared/protocol';
import { SEAT_COUNT } from '../../shared/village';
import { DRAWN, shareOut } from '../../src/net/crowd';

/** Reports in a second that go to one of so many, who stand a step from each other. */
function toEach(size: number, apart = 0.5): { readonly shares: number[]; readonly sum: number } {
  const distances = Array.from({ length: size - 1 }, (_, index) => (index + 1) * apart);
  const shares = shareOut(distances, size, REPORT_RATE);
  return { shares, sum: shares.reduce((sum, every) => sum + REPORT_RATE / every, 0) };
}

describe('how often who is told of whom', () => {
  it('goes by the distance while there are a few', () => {
    expect(shareOut([2, 17, 40, 59, 100], 6, REPORT_RATE)).toEqual([1, 1, 2, 2, 6]);
    expect(toEach(8).shares).toEqual([1, 1, 1, 1, 1, 1, 1]);
  });

  it('is less for those behind others in a crowd, and never more for them', () => {
    const { shares } = toEach(30);
    expect(shares[0]).toBeLessThan(shares[DRAWN - 1] ?? 0);
    shares.slice(1).forEach((every, index) => {
      expect(every).toBeGreaterThanOrEqual(shares[index] ?? 0);
    });
  });

  it('is never more in all than the line of one home carries, however many there are', () => {
    for (let size = 2; size <= SEAT_COUNT; size += 1) {
      const messages = toEach(size).sum * size;
      expect(messages, String(size)).toBeLessThan(2400);
      // Without it that would be 80,640 for sixty-four.
      expect(messages).toBeLessThanOrEqual(size * (size - 1) * REPORT_RATE);
    }
  });
});
