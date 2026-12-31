import { readFileSync, readdirSync } from 'node:fs';
import { describe, expect, it, vi } from 'vitest';
import { DOG_PROFILES } from '../../src/data/dogs';
import { LESSON_STAGES } from '../../src/data/school';
import { unpackAdpcm } from '../../src/game/audio/adpcm';
import { AudioSystem } from '../../src/game/audio/AudioSystem';
import {
  BARKS,
  BARN_CALLS,
  BATCHES,
  CALLS,
  CHANT,
  FEAST_TUNE,
  isRecorded,
  loadRecordings,
  RAIN,
  RECORDINGS,
  SCHOOL_VOICES,
  THUNDER,
} from '../../src/game/audio/recordings';
import { SOUND_CUES } from '../../src/game/audio/soundCues';
import { FakeAudioEngine } from './fakeAudio';

const NAMES = Object.keys(RECORDINGS).filter(isRecorded);
/** Cats, cattle and cocks, who take longer over what they have to say. */
const ANIMALS = Object.values(CALLS).flat();
/** Pigs, chicks and ducklings. */
const BARN = Object.values(BARN_CALLS).flat();
const PUPILS = Object.values(SCHOOL_VOICES);
const CLAPS = Object.values(THUNDER);
const OTHERS: readonly string[] = [
  ...ANIMALS,
  ...BARN,
  ...PUPILS,
  RAIN,
  ...CLAPS,
  CHANT,
  FEAST_TUNE,
];
const DOGS = NAMES.filter((name) => !OTHERS.includes(name));

/** A file as it is shipped. */
function fileOf(name: string): ArrayBuffer {
  const file = readFileSync(`public/assets/audio/${name}.wav`);
  expect(file.toString('latin1', 0, 4) + file.toString('latin1', 8, 12)).toBe('RIFFWAVE');
  return new Uint8Array(file).buffer;
}

/** The same file, but its header says that its blocks are nothing long. */
function withoutBlocks(file: ArrayBuffer): ArrayBuffer {
  const text = new TextDecoder('latin1').decode(file);
  new DataView(file).setUint16(text.indexOf('fmt ') + 8 + 12, 0, true);
  return file;
}

describe('the recordings of the dogs, and of the player crying out', () => {
  it('are there, each with a source and a licence written down, and nothing else is', () => {
    const files = readdirSync('public/assets/audio').map((file) => file.replace('.wav', ''));
    expect(files.sort()).toEqual([...NAMES].sort());
    const credits = readFileSync('public/assets/ASSET_CREDITS.md', 'utf8');
    for (const name of NAMES) expect(credits, name).toContain(`\`${name}\``);
  });

  it.each([...DOGS, ...ANIMALS, ...BARN])('%s is short, and begins and ends in silence', (name) => {
    const { rate, samples } = unpackAdpcm(fileOf(name));
    expect(rate).toBe(24000);
    expect(samples.length / rate).toBeGreaterThan(0.2);
    expect(samples.length / rate).toBeLessThan(
      DOGS.includes(name) ? 1.3 : CALLS.crow.some((crow) => crow === name) ? 2.7 : 1.7,
    );
    const peak = samples.reduce((most, sample) => Math.max(most, Math.abs(sample)), 0);
    expect(peak).toBeCloseTo(0.9, 1);
    // No click at either end.
    expect(Math.abs(samples[0] ?? 1)).toBeLessThan(0.01);
    expect(Math.abs(samples.at(-1) ?? 1)).toBeLessThan(0.01);
  });

  it('are small enough to load beside the game', () => {
    const bytes = DOGS.reduce((sum, name) => sum + fileOf(name).byteLength, 0);
    expect(bytes).toBeLessThan(90_000);
    const calls = ANIMALS.reduce((sum, name) => sum + fileOf(name).byteLength, 0);
    expect(calls).toBeLessThan(140_000);
    const barn = BARN.reduce((sum, name) => sum + fileOf(name).byteLength, 0);
    expect(barn).toBeLessThan(100_000);
  });

  it('make a bark the loudest thing there is, without making it a bang', () => {
    const notes = Object.values(SOUND_CUES).flat();
    const loudest = Math.max(...notes.map(({ level }) => level));
    for (const bark of [...BARKS.big, ...BARKS.small]) {
      expect(RECORDINGS[bark] * 0.9, bark).toBeGreaterThan(loudest * 1.5);
      expect(RECORDINGS[bark], bark).toBeLessThanOrEqual(0.7);
    }
    for (const softer of ['growl', 'yip', 'pant', 'ow-1', 'ow-2', 'ow-3', 'ow-4'] as const)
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

describe('the recording of the monk', () => {
  const { rate, samples } = unpackAdpcm(fileOf(CHANT));
  /** How loud a stretch of it is, as a root mean square; times in seconds. */
  const loudness = (from: number, to: number): number => {
    const part = samples.subarray(from * rate, to * rate);
    return Math.sqrt(part.reduce((sum, sample) => sum + sample * sample, 0) / part.length);
  };
  const length = samples.length / rate;

  it('goes on for half a minute, and can go round without a click or a jump', () => {
    expect(length).toBeGreaterThan(30);
    expect(length).toBeLessThan(45);
    expect(Math.abs(samples[0] ?? 1)).toBeLessThan(0.01);
    expect(Math.abs(samples.at(-1) ?? 1)).toBeLessThan(0.01);
    // It ends where he draws breath, and not in the middle of a word.
    expect(loudness(length - 0.15, length)).toBeLessThan(loudness(0, length) / 4);
  });

  it('is loud throughout, and quieter than a bark', () => {
    for (let at = 1; at + 2 < length; at += 2)
      expect(loudness(at, at + 2), `at ${String(at)} s`).toBeGreaterThan(0.06);
    expect(RECORDINGS[CHANT]).toBeLessThan(RECORDINGS['bark-big-4']);
  });

  it('comes by itself, so that the dogs do not wait for it', () => {
    expect(fileOf(CHANT).byteLength).toBeLessThan(320_000);
    expect(BATCHES).toContainEqual(ANIMALS);
    expect(BATCHES).toContainEqual(BARN);
    expect(BATCHES).toContainEqual([CHANT]);
    expect(BATCHES).toContainEqual([FEAST_TUNE]);
    expect(BATCHES.flat().sort()).toEqual([...NAMES].sort());
  });
});

/** A recording, how long it is, and how loud a stretch of it is; times in seconds. */
function open(name: string) {
  const { rate, samples } = unpackAdpcm(fileOf(name));
  const loudness = (from: number, to: number): number => {
    const part = samples.subarray(Math.round(from * rate), Math.round(to * rate));
    return Math.sqrt(part.reduce((sum, sample) => sum + sample * sample, 0) / part.length);
  };
  return { samples, loudness, length: samples.length / rate };
}

/** What goes round takes no bigger a step from its end to its beginning than there is within it. */
function expectRound(samples: Float32Array): void {
  let widest = 0;
  for (let at = 1; at < samples.length; at += 1)
    widest = Math.max(widest, Math.abs((samples[at] ?? 0) - (samples[at - 1] ?? 0)));
  expect(Math.abs((samples[0] ?? 1) - (samples.at(-1) ?? 0))).toBeLessThan(widest / 2);
  expect(samples.reduce((most, sample) => Math.max(most, Math.abs(sample)), 0)).toBeLessThan(1);
}

describe('the recordings of a storm', () => {
  it('are of rain that goes on and on, as loud at its end as at its beginning', () => {
    const { samples, loudness, length } = open(RAIN);
    expectRound(samples);
    expect(length).toBeCloseTo(8, 3);
    for (let at = 0; at + 1 <= length; at += 1) {
      const share = loudness(at, at + 1) / loudness(0, length);
      expect(share, `at ${String(at)} s`).toBeGreaterThan(0.8);
      expect(share, `at ${String(at)} s`).toBeLessThan(1.25);
    }
  });

  it('and of thunder that dies away: overhead it cracks, far away it only rolls', () => {
    /** How soon it is as loud as it gets, in seconds. */
    const peaks = CLAPS.map((name) => {
      const { samples, loudness, length } = open(name);
      expect(Math.abs(samples[0] ?? 1), name).toBeLessThan(0.02);
      expect(Math.abs(samples.at(-1) ?? 1), name).toBeLessThan(0.01);
      expect(length).toBeGreaterThan(4);
      expect(length).toBeLessThan(7);
      expect(loudness(length - 0.5, length), name).toBeLessThan(loudness(0, length) / 3);
      const most = samples.reduce((peak, sample) => Math.max(peak, Math.abs(sample)), 0);
      expect(most).toBeCloseTo(0.9, 1);
      return samples.findIndex((sample) => Math.abs(sample) > most * 0.8) / 24000;
    });
    const [near = 9, , far = 0] = peaks;
    expect(near).toBeLessThan(0.6);
    expect(far).toBeGreaterThan(near);
  });

  it('come together, and by themselves', () => {
    const storm = [RAIN, ...CLAPS] as const;
    expect(BATCHES).toContainEqual(storm);
    const bytes = storm.reduce((sum, name) => sum + fileOf(name).byteLength, 0);
    expect(bytes).toBeLessThan(320_000);
    for (const name of storm)
      expect(RECORDINGS[name]).toBeLessThanOrEqual(RECORDINGS['bark-big-4']);
  });
});

describe('the recordings of the children at school', () => {
  const { yard, reading, cheer } = SCHOOL_VOICES;

  it.each([yard, reading])('%s goes round without a click', (name) => {
    const { samples, length } = open(name);
    expectRound(samples);
    expect(length).toBeGreaterThan(7.9);
  });

  it('is a yard full of children that is as loud at its end as at its beginning', () => {
    const { loudness, length } = open(yard);
    expect(length).toBeGreaterThan(20);
    for (let at = 0; at + 2 < length; at += 2)
      expect(loudness(at, at + 2), `at ${String(at)} s`).toBeGreaterThan(0.05);
  });

  it('is a class that draws breath after every line, in time with its books', () => {
    const { loudness, length } = open(reading);
    const read = LESSON_STAGES.find(([what]) => what === 'read');
    expect(length).toBeCloseTo(read?.[1] ?? 0, 2);
    for (const line of [0, 4]) {
      expect(loudness(line + 3.55, line + 3.95)).toBeLessThan(0.01);
      // Louder on a syllable than between two.
      for (let at = line + 0.25; at < line + 3.5; at += 0.5)
        expect(loudness(at - 0.08, at + 0.08)).toBeGreaterThan(
          Math.min(loudness(at + 0.21, at + 0.29), 0.08),
        );
    }
  });

  it('cheers out loud and dies away, and comes with the others of the school', () => {
    const { loudness, samples, length } = open(cheer);
    expect(loudness(0.3, 1)).toBeGreaterThan(loudness(length - 0.4, length) * 4);
    expect(Math.abs(samples[0] ?? 1)).toBeLessThan(0.01);
    expect(Math.abs(samples.at(-1) ?? 1)).toBeLessThan(0.01);
    expect(BATCHES).toContainEqual(PUPILS);
    const bytes = PUPILS.reduce((sum, name) => sum + fileOf(name).byteLength, 0);
    expect(bytes).toBeLessThan(300_000);
    for (const name of PUPILS) expect(RECORDINGS[name]).toBeLessThan(RECORDINGS['bark-big-4']);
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

  it.each(['before', 'after'])('plays them when they arrived %s the first press', (when) => {
    const { engine, audio, info } = start();
    const files = new Map([['bark-big-1', fileOf('bark-big-1')]] as const);
    if (when === 'before') audio.addRecordings(files);
    audio.unlock();
    // Not there yet: nothing is heard, and nothing fails.
    if (when === 'after') {
      audio.play('bark-big-1');
      expect(info()).toMatchObject({ 'audio.played': 0, 'audio.dropped': 0 });
      audio.addRecordings(files);
    }
    expect(info()['audio.recordings']).toBe(1);
    const before = engine.sources.length;
    audio.play('bark-big-1', { pan: 0.4, gain: 0.5, rate: 1.1 });
    const source = engine.sources[before];
    if (!source) throw new Error('Nothing played');
    expect(source.playbackRate.value).toBe(1.1);
    expect(source.loop).toBe(false);
    expect(source.buffer?.duration).toBeCloseTo(0.32);
    // It is the sound itself, not a buffer of silence.
    expect(Math.max(...(source.buffer?.getChannelData(0) ?? []))).toBeGreaterThan(0.5);
    expect(engine.gains.some(({ gain }) => gain.value === RECORDINGS['bark-big-1'])).toBe(true);
    expect(engine.wayOut(source)).toContain(engine.panners.at(-1));
    expect(info()).toMatchObject({ 'audio.played': 1, 'audio.voices': 1 });
    engine.currentTime += 0.4;
    expect(info()['audio.voices']).toBe(0);
  });

  it('keeps what came first when more arrives, before the first press and after it', () => {
    const { audio, info } = start();
    audio.addRecordings(new Map([['yip', fileOf('yip')]] as const));
    audio.addRecordings(new Map([['pant', fileOf('pant')]] as const));
    audio.unlock();
    expect(info()['audio.recordings']).toBe(2);
    audio.addRecordings(new Map([['growl', fileOf('growl')]] as const));
    expect(info()['audio.recordings']).toBe(3);
  });

  it('leaves out a file that is no sound', () => {
    const { audio, info } = start();
    const warned = vi.spyOn(console, 'error').mockImplementation(() => undefined);
    audio.unlock();
    // One that is empty, one that is a page of text, one that breaks off in its middle, and one
    // whose blocks have no size, through which nobody would ever get.
    const page = new TextEncoder().encode('<!doctype html><title>Not found</title>'.repeat(9));
    const files = new Map([
      ['growl', new ArrayBuffer(0)],
      ['yip', page.buffer],
      ['pant', fileOf('pant').slice(0, 900)],
      ['bark-big-1', withoutBlocks(fileOf('bark-big-1'))],
    ] as const);
    audio.addRecordings(files);
    for (const name of files.keys()) audio.play(name);
    expect(info()).toMatchObject({ 'audio.recordings': 0, 'audio.played': 0 });
    expect(warned).not.toHaveBeenCalled();
    warned.mockRestore();
  });
});
