import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { GAME_CONFIG } from '../../src/game/GameConfig';
import { nextTask, runInSlices } from '../../src/game/runInSlices';
import type { Steps } from '../../src/utils/Works';

const { slice } = GAME_CONFIG.loading;

describe('runInSlices', () => {
  let now = 0;
  beforeEach(() => {
    now = 0;
    vi.spyOn(performance, 'now').mockImplementation(() => now);
  });
  afterEach(() => {
    vi.restoreAllMocks();
  });

  /** Work of `count` steps that take `ms` each, and a note of how it went. */
  function work(count: number, ms: number) {
    const log = { done: 0, cleared: false };
    function* steps(): Steps<string> {
      try {
        for (let step = 1; step <= count; step += 1) {
          now += ms;
          log.done = step;
          yield step / count;
        }
        return 'built';
      } finally {
        log.cleared = true;
      }
    }
    return { steps: steps(), log };
  }

  it('gives others their turn whenever a slice is over, and tells how far it is', async () => {
    const { steps, log } = work(12, slice / 4);
    const turns: number[] = [];
    const shares: number[] = [];
    const built = await runInSlices(steps, {
      signal: new AbortController().signal,
      breathe: () => {
        turns.push(log.done);
        return Promise.resolve();
      },
      onProgress: (share) => shares.push(share),
    });
    expect(built).toBe('built');
    expect(turns).toEqual([4, 8, 12]);
    expect(shares).toEqual([4 / 12, 8 / 12, 1]);
  });

  it('does not wait at all for what fits into one slice', async () => {
    const breathe = vi.fn(() => Promise.resolve());
    const { steps } = work(3, slice / 4);
    const { signal } = new AbortController();
    expect(await runInSlices(steps, { signal, breathe })).toBe('built');
    expect(breathe).not.toHaveBeenCalled();
  });

  it('stops where it is when nobody wants it any more, and has it clear up', async () => {
    const { steps, log } = work(10, slice);
    const abort = new AbortController();
    const built = await runInSlices(steps, {
      signal: abort.signal,
      breathe: () => {
        if (log.done === 3) abort.abort();
        return Promise.resolve();
      },
    });
    expect(built).toBeNull();
    expect(log).toEqual({ done: 3, cleared: true });
  });

  it('fails if the work does', async () => {
    function* steps(): Steps<void> {
      yield 0;
      now += slice;
      yield 0.5;
      throw new Error('no wood');
    }
    const options = { signal: new AbortController().signal, breathe: nextTask };
    await expect(runInSlices(steps(), options)).rejects.toThrow('no wood');
  });
});
