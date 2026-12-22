import { beforeEach, describe, expect, it, vi } from 'vitest';
import { GAME_CONFIG } from '../../src/game/GameConfig';
import { GameLoop } from '../../src/game/GameLoop';
import { FakeScheduler } from './FakeScheduler';

const { fixedStep, maxCatchUpSteps } = GAME_CONFIG.simulation;
const STEP_MS = fixedStep * 1000;

describe('GameLoop', () => {
  let scheduler: FakeScheduler;
  const update = vi.fn<(dt: number) => void>();
  const render = vi.fn<(alpha: number) => void>();
  const onError = vi.fn<(error: unknown) => void>();
  let loop: GameLoop;

  beforeEach(() => {
    vi.resetAllMocks();
    scheduler = new FakeScheduler();
    loop = new GameLoop(scheduler, { update, render, onError });
  });

  it('simulates in fixed steps regardless of the frame rate', () => {
    loop.start();
    scheduler.frame();
    for (let i = 0; i < 10; i += 1) scheduler.frame(STEP_MS * 2.05);

    expect(update).toHaveBeenCalledTimes(20);
    expect(update.mock.calls.every(([dt]) => dt === fixedStep)).toBe(true);
    expect(render).toHaveBeenCalledTimes(11);
  });

  it('passes the leftover fraction of a step to render', () => {
    loop.start();
    scheduler.frame();
    scheduler.frame(STEP_MS * 1.25);

    expect(update).toHaveBeenCalledTimes(1);
    expect(render.mock.lastCall?.[0]).toBeCloseTo(0.25);
  });

  it('caps catch-up work after a long stall and drops the backlog', () => {
    loop.start();
    scheduler.frame();
    scheduler.frame(60_000);
    expect(update).toHaveBeenCalledTimes(maxCatchUpSteps);
    expect(render.mock.lastCall?.[0]).toBeLessThan(1);

    update.mockClear();
    scheduler.frame(STEP_MS * 1.01);
    expect(update.mock.calls.length).toBeLessThanOrEqual(2);
  });

  it('does not simulate the time spent stopped', () => {
    loop.start();
    scheduler.frame();
    loop.stop();
    expect(scheduler.pendingCount).toBe(0);

    scheduler.frame(10_000);
    loop.start();
    scheduler.frame();
    expect(update).not.toHaveBeenCalled();
  });

  it('never schedules more than one frame at a time', () => {
    loop.start();
    loop.start();
    expect(scheduler.pendingCount).toBe(1);

    render.mockImplementationOnce(() => {
      loop.stop();
      loop.start();
    });
    scheduler.frame();
    expect(scheduler.pendingCount).toBe(1);
  });

  it('stops immediately when update stops it', () => {
    loop.start();
    scheduler.frame();
    render.mockClear();
    update.mockImplementation(() => {
      loop.stop();
    });
    scheduler.frame(STEP_MS * 3.5);

    expect(update).toHaveBeenCalledTimes(1);
    expect(render).not.toHaveBeenCalled();
    expect(scheduler.pendingCount).toBe(0);
  });

  it('stops and reports once when a callback throws', () => {
    const failure = new Error('boom');
    render.mockImplementation(() => {
      throw failure;
    });
    loop.start();
    scheduler.frame();
    scheduler.frame();

    expect(onError).toHaveBeenCalledExactlyOnceWith(failure);
    expect(loop.running).toBe(false);
    expect(scheduler.pendingCount).toBe(0);
  });
});
