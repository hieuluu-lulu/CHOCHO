import { describe, expect, it, vi } from 'vitest';
import { createGameStore } from '../../src/app/gameStore';
import { wireRecordings } from '../../src/app/wireRecordings';
import { BARKS, BATCHES, CHANT, FEAST_TUNE } from '../../src/game/audio/recordings';

describe('wireRecordings', () => {
  function setup() {
    const status = createGameStore();
    const asked: string[] = [];
    const audio = { addRecordings: vi.fn() };
    const read = (url: string): Promise<ArrayBuffer> => {
      asked.push(url.replace('/assets/audio/', '').replace('.wav', ''));
      return Promise.resolve(new ArrayBuffer(4));
    };
    wireRecordings({ audio, status, baseUrl: '/assets/', read });
    return { status, asked, audio };
  }

  it('fetches the dogs at once and everything else when the title is up', async () => {
    const { status, asked, audio } = setup();
    expect(asked).toEqual([...(BATCHES[0] ?? [])]);
    expect(asked).toEqual(expect.arrayContaining([...BARKS.big, ...BARKS.small]));
    status.setStatus({ phase: 'booting' });
    status.setStatus({ phase: 'loading', progress: 1 });
    expect(asked).not.toContain(CHANT);

    status.setStatus({ phase: 'title' });
    expect(asked).toEqual(expect.arrayContaining([CHANT, FEAST_TUNE]));
    expect([...asked].sort()).toEqual(BATCHES.flat().sort());
    await vi.waitFor(() => {
      expect(audio.addRecordings).toHaveBeenCalledTimes(BATCHES.length);
    });
  });

  it('fetches nothing twice for whoever comes back to the title', () => {
    const { status, asked } = setup();
    status.setStatus({ phase: 'title' });
    const { length } = asked;
    status.setStatus({ phase: 'running' });
    status.setStatus({ phase: 'title' });
    expect(asked).toHaveLength(length);
  });
});
