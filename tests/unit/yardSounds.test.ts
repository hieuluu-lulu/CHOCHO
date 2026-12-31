import { describe, expect, it, vi } from 'vitest';
import { SOUND_CUES } from '../../src/game/audio/soundCues';
import { Scatter, STUFF, type StuffId, type Throw } from '../../src/game/entities/Stock/Scatter';
import { StuffSounds } from '../../src/game/entities/Stock/StuffSounds';
import { yardNoises } from '../../src/scenes/stock/yardSounds';
import { createRandom } from '../../src/utils/createRandom';

const FROM: Throw = { x: 3, y: 1, z: -2, vx: 0, vy: 0, vz: 0, apart: 0, spread: 0, floor: 0 };
const STEP = 1 / 60;

describe('what is heard of somebody who looks after animals', () => {
  it('is where the grain, the water or the mud flies, once for as long as it takes', () => {
    const hear = vi.fn();
    const scatter = new Scatter(createRandom(4), new StuffSounds(hear));
    // For half a second a few grains leave the hand at every step.
    for (let step = 0; step < 30; step += 1) {
      scatter.fling('grain', 3, FROM);
      scatter.step(STEP);
    }
    expect(hear.mock.calls.length).toBeGreaterThanOrEqual(4);
    expect(hear.mock.calls.length).toBeLessThanOrEqual(6);
    expect(hear.mock.calls[0]?.slice(0, 2)).toEqual(['grain', FROM]);
    // Another kind does not wait for it, and nothing at all is not heard.
    hear.mockClear();
    scatter.fling('mud', 0, FROM);
    expect(hear).not.toHaveBeenCalled();
    scatter.fling('mud', 9, FROM);
    scatter.fling('water', 9, FROM);
    expect(hear.mock.calls.map(([cue]) => cue as string)).toEqual(['squelch', 'trickle']);
  });

  it('has a sound for everything that flies about', () => {
    for (const what of Object.keys(STUFF) as StuffId[]) {
      const hear = vi.fn();
      new StuffSounds(hear).flies(what, FROM);
      expect(hear, what).toHaveBeenCalledTimes(1);
      expect(Object.keys(SOUND_CUES)).toContain(hear.mock.calls[0]?.[0]);
    }
  });

  it('is told of what the player handles, and leaves all other pastimes as they were', () => {
    expect(yardNoises('ladle', 'yard')?.map(({ cue }) => cue)).toEqual(['bucket']);
    // The grain is heard by itself.
    expect(yardNoises('strew', 'yard')).toEqual([]);
    expect(yardNoises('strew', 'hens')).toBeNull();
    expect(yardNoises('take', 'stock-shop')).toBeNull();
    expect(yardNoises('done', 'yard')).toBeNull();
    for (const [event, id] of [
      ['penned', 'runaway'],
      ['done', 'flock'],
    ] as const)
      expect(yardNoises(event, id)?.some(({ cue }) => cue === 'chime')).toBe(true);
  });
});
