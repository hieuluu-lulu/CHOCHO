import { readFileSync, readdirSync } from 'node:fs';
import { describe, expect, it, vi } from 'vitest';
import { DOG_PROFILES } from '../../src/data/dogs';
import { AudioSystem } from '../../src/game/audio/AudioSystem';
import { BARKS, isRecorded, loadRecordings, RECORDINGS } from '../../src/game/audio/recordings';
import { SOUND_CUES } from '../../src/game/audio/soundCues';
import { FakeAudioEngine } from './fakeAudio';

const NAMES = Object.keys(RECORDINGS).filter(isRecorded);

/** The samples of a file as it is shipped: 16 bits, one channel. */
function samplesOf(name: string): { rate: number; channels: number; samples: number[] } {
  const file = readFileSync(`public/assets/audio/${name}.wav`);
  expect(file.toString('latin1', 0, 4) + file.toString('latin1', 8, 12)).toBe('RIFFWAVE');
  const samples: number[] = [];
  for (let at = 44; at < file.length; at += 2) samples.push(file.readInt16LE(at) / 32768);
  return { rate: file.readUInt32LE(24), channels: file.readUInt16LE(22), samples };
}

describe('the recordings of dogs', () => {
  it('are there, each with a source and a licence written down, and nothing else is', () => {
    const files = readdirSync('public/assets/audio').map((file) => file.replace('.wav', ''));
    expect(files.sort()).toEqual([...NAMES].sort());
    const credits = readFileSync('public/assets/ASSET_CREDITS.md', 'utf8');
    for (const name of NAMES) expect(credits, name).toContain(`\`${name}\``);
  });

  it.each(NAMES)('%s is short, even in loudness, and begins and ends in silence', (name) => {
    const { rate, channels, samples } = samplesOf(name);
    expect([rate, channels]).toEqual([24000, 1]);
    expect(samples.length / rate).toBeGreaterThan(0.2);
    expect(samples.length / rate).toBeLessThan(1.3);
    const peak = samples.reduce((most, sample) => Math.max(most, Math.abs(sample)), 0);
    expect(peak).toBeCloseTo(0.9, 1);
    // No click at either end.
    expect(Math.abs(samples[0] ?? 1)).toBeLessThan(0.01);
    expect(Math.abs(samples.at(-1) ?? 1)).toBeLessThan(0.01);
  });

  it('are small enough to load beside the game', () => {
    const bytes = NAMES.reduce((sum, name) => sum + samplesOf(name).samples.length * 2, 0);
    expect(bytes).toBeLessThan(300_000);
  });

  it('make a bark the loudest thing there is, without making it a bang', () => {
    const notes = Object.values(SOUND_CUES).flat();
    const loudest = Math.max(...notes.map(({ level }) => level));
    for (const bark of [...BARKS.big, ...BARKS.small]) {
      expect(RECORDINGS[bark] * 0.9, bark).toBeGreaterThan(loudest * 1.5);
      expect(RECORDINGS[bark], bark).toBeLessThanOrEqual(0.7);
    }
    for (const softer of ['growl', 'yip', 'pant'] as const)
      expect(RECORDINGS[softer]).toBeLessThan(RECORDINGS['bark-big-4']);
  });

  it('give every dog a bark of its size at a pitch at which it is still a dog', () => {
    for (const { voice } of Object.values(DOG_PROFILES)) {
      expect(BARKS[voice.bark].length).toBeGreaterThanOrEqual(4);
      expect(voice.pitch).toBeGreaterThanOrEqual(0.85);
      expect(voice.pitch).toBeLessThanOrEqual(1.2);
    }
    expect(DOG_PROFILES.u.voice.bark).toBe('small');
    expect(DOG_PROFILES.vang.voice.bark).toBe('big');
  });
});

describe('loading the recordings', () => {
  it('asks for every file, once more for one that failed, and goes on without what is missing', async () => {
    const asked: string[] = [];
    const files = await loadRecordings('/assets/', (url) => {
      asked.push(url);
      const again = asked.filter((other) => other === url).length > 1;
      if (url.endsWith('growl.wav')) return Promise.reject(new Error('gone'));
      if (url.endsWith('yip.wav') && !again) return Promise.reject(new Error('once'));
      return Promise.resolve(new ArrayBuffer(8));
    });
    expect(asked).toContain('/assets/audio/bark-big-1.wav');
    expect(asked.filter((url) => url.endsWith('growl.wav'))).toHaveLength(2);
    expect([...files.keys()].sort()).toEqual(NAMES.filter((name) => name !== 'growl').sort());
  });

  const settled = () => new Promise((resolve) => setTimeout(resolve, 0));
  const start = () => {
    const engine = new FakeAudioEngine();
    const audio = new AudioSystem(() => engine);
    const info = (): Record<string, number | string | boolean> => {
      const read = {};
      audio.describe(read);
      return read;
    };
    return { engine, audio, info };
  };

  it.each(['before', 'after'])('plays them when they arrived %s the first press', async (when) => {
    const { engine, audio, info } = start();
    const files = new Map([['bark-big-1', new ArrayBuffer(8)]] as const);
    if (when === 'before') audio.addRecordings(files);
    audio.unlock();
    await settled();
    // Not there yet: nothing is heard, and nothing fails.
    if (when === 'after') {
      audio.play('bark-big-1');
      expect(info()).toMatchObject({ 'audio.played': 0, 'audio.dropped': 0 });
      audio.addRecordings(files);
      await settled();
    }
    expect(info()['audio.recordings']).toBe(1);
    const before = engine.sources.length;
    audio.play('bark-big-1', { pan: 0.4, gain: 0.5, rate: 1.1 });
    const source = engine.sources[before];
    if (!source) throw new Error('Nothing played');
    expect(source.playbackRate.value).toBe(1.1);
    expect(source.loop).toBe(false);
    expect(source.buffer?.duration).toBeCloseTo(1 / 3);
    expect(engine.gains.some(({ gain }) => gain.value === RECORDINGS['bark-big-1'])).toBe(true);
    expect(engine.wayOut(source)).toContain(engine.panners.at(-1));
    expect(info()).toMatchObject({ 'audio.played': 1, 'audio.voices': 1 });
    engine.currentTime += 0.4;
    expect(info()['audio.voices']).toBe(0);
  });

  it('leaves out a file that is no sound', async () => {
    const { audio, info } = start();
    const warned = vi.spyOn(console, 'error').mockImplementation(() => undefined);
    audio.unlock();
    audio.addRecordings(new Map([['growl', new ArrayBuffer(0)]] as const));
    await settled();
    audio.play('growl');
    expect(info()).toMatchObject({ 'audio.recordings': 0, 'audio.played': 0 });
    expect(warned).not.toHaveBeenCalled();
    warned.mockRestore();
  });
});
