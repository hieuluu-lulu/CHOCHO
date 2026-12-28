import { describe, expect, it } from 'vitest';
import { REPORT_RATE } from '../../shared/protocol';
import { RemoteTrack } from '../../src/net/RemoteTrack';
import { reportWith } from './fakeRoom';

const DT = 1 / 60;
const EVERY = 1 / REPORT_RATE;

describe('the way a friend moves', () => {
  /**
   * Somebody walks along X at 3 m/s, and their reports are late by up to `jitter` seconds.
   * Returns where they were shown to be, frame by frame.
   */
  function watch(
    jitter: number,
    seconds = 4,
    isDue: (index: number) => boolean = () => true,
  ): number[] {
    const track = new RemoteTrack();
    const mail = Array.from({ length: Math.round(seconds / EVERY) }, (_, index) => ({
      at: index * EVERY + jitter * Math.abs(Math.sin(index * 12.9898)),
      report: reportWith({ time: 50 + index * EVERY, x: index * EVERY * 3 }),
    })).filter((_, index) => isDue(index));
    const seen: number[] = [];
    for (let now = 0; now < seconds; now += DT) {
      while (mail[0] && mail[0].at <= now) {
        const letter = mail.shift();
        if (letter) track.push(letter.report);
      }
      track.advance(DT);
      seen.push(track.motion.x);
    }
    return seen;
  }

  it('is as even as they walk, a moment later, however unevenly the reports come', () => {
    for (const jitter of [0, 0.03, 0.06]) {
      // Once it has settled in.
      const shown = watch(jitter).slice(60);
      const speeds = shown.slice(1).map((x, index) => (x - (shown[index] ?? 0)) / DT);
      expect(Math.min(...speeds), `slowest with ${String(jitter)} s`).toBeGreaterThan(2.2);
      expect(Math.max(...speeds), `fastest with ${String(jitter)} s`).toBeLessThan(3.8);
      // They are at 12 m by now, and shown a good step behind that.
      expect(12 - (shown.at(-1) ?? 0)).toBeLessThan(0.75);
    }
  });

  it('is as even from far away, where only every sixth report arrives, and when they come near', () => {
    const speedsOf = (shown: number[]): number[] =>
      shown.slice(1).map((x, index) => (x - (shown[index] ?? 0)) / DT);
    const far = speedsOf(watch(0.03, 8, (index) => index % 6 === 0).slice(150));
    expect(Math.min(...far)).toBeGreaterThan(2);
    expect(Math.max(...far)).toBeLessThan(4);
    // In the middle of the way they come so near that every report is told.
    const nearing = speedsOf(watch(0.03, 10, (index) => index % 6 === 0 || index > 100).slice(150));
    expect(Math.min(...nearing)).toBeGreaterThan(2);
    expect(Math.max(...nearing)).toBeLessThan(4.6);
  });

  it('comes to an end where the last report left them, and says that it has', () => {
    const track = new RemoteTrack();
    expect(track.known).toBe(false);
    track.advance(1);
    for (let index = 0; index < 10; index += 1) {
      track.push(reportWith({ time: index * EVERY, x: index }));
      track.advance(EVERY);
    }
    expect(track.silent).toBe(false);
    track.advance(1);
    expect(track.motion.x).toBe(9);
    expect(track.silent).toBe(true);
    // Their game was paused and goes on: no time has passed in it.
    track.push(reportWith({ time: 0.5, x: 10 }));
    expect(track.silent).toBe(false);
    for (let frame = 0; frame < 12; frame += 1) track.advance(DT);
    expect(track.motion.x).toBeCloseTo(10);
  });

  it('takes no notice of old news, but does of another visit with another clock', () => {
    const track = new RemoteTrack();
    track.push(reportWith({ time: 100, x: 1 }));
    track.push(reportWith({ time: 99.9, x: 7 }));
    track.push(reportWith({ time: 100, x: 7 }));
    track.advance(1);
    expect(track.motion.x).toBe(1);
    track.push(reportWith({ time: 2, x: 5 }));
    track.advance(DT);
    expect(track.motion.x).toBe(5);
  });

  it('does not fly across the village when somebody is put back at the gate', () => {
    const track = new RemoteTrack();
    track.push(reportWith({ time: 1, x: 0 }));
    track.push(reportWith({ time: 1 + EVERY, x: 80 }));
    const seen = new Set<number>();
    for (let frame = 0; frame < 30; frame += 1) {
      track.advance(DT / 2);
      seen.add(track.motion.x);
    }
    expect([...seen]).toEqual([0, 80]);
  });
});
