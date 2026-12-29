// @vitest-environment jsdom
import { readFileSync } from 'node:fs';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { createGameStore, createHudStore } from '../../src/app/gameStore';
import { wireSounds } from '../../src/app/wireSounds';
import { AudioSystem } from '../../src/game/audio/AudioSystem';
import type { Voice } from '../../src/game/audio/audioEngine';
import { RECORDINGS } from '../../src/game/audio/recordings';
import { AMBIENCE, MUSIC, SOUND_CUES, type SynthesisedCue } from '../../src/game/audio/soundCues';
import { EMPTY_HUD } from '../../src/game/GameplayHud';
import { createRandom } from '../../src/utils/createRandom';
import { FakeAudioEngine, FakeGain, FakePanner } from './fakeAudio';

function listening() {
  const engine = new FakeAudioEngine();
  const create = vi.fn(() => engine);
  const audio = new AudioSystem(create, createRandom(5));
  const info = (): Record<string, number | string | boolean> => {
    const read: Record<string, number | string | boolean> = {};
    audio.describe(read);
    return read;
  };
  /** The buses, in the order they are made: master, music, effects, tune, village, output. */
  const buses = () => {
    const [master, music, sfx, tune, village, output] = engine.gains;
    if (!master || !music || !sfx || !tune || !village || !output) throw new Error('No buses');
    return { master, music, sfx, tune, village, output };
  };
  return { engine, create, audio, info, buses };
}

describe('what is heard', () => {
  it('is nothing, and costs nothing, before the first press', () => {
    const { create, audio, info } = listening();
    audio.setVolumes({ master: 1, music: 1, sfx: 1 });
    audio.play('tick');
    audio.setTension(1);
    audio.update();
    expect(create).not.toHaveBeenCalled();
    expect(audio.running).toBe(false);
    expect(info()).toMatchObject({ 'audio.state': 'locked', 'audio.played': 0, 'audio.level': 0 });
  });

  it('starts at a press: the tune under music, the village under effects, both under a limited master', () => {
    const { engine, create, audio, info, buses } = listening();
    audio.setVolumes({ master: 0.8, music: 0.5, sfx: 1 });
    audio.unlock();
    audio.unlock();
    expect(create).toHaveBeenCalledOnce();
    expect(audio.running).toBe(true);
    const { master, music, sfx, tune, village, output } = buses();
    const [limiter] = engine.compressors;
    expect(engine.wayOut(tune)).toEqual([music, master, limiter, output, engine.destination]);
    expect(engine.wayOut(village)).toEqual([sfx, master, limiter, output, engine.destination]);
    // What is written quiet is turned up as a whole, after the limiter, and not by much.
    expect(output.gain.value).toBeGreaterThan(1);
    expect(output.gain.value).toBeLessThanOrEqual(2);
    // The loudest moments are held down, hard and at once: this is a limiter.
    expect(limiter?.threshold.value).toBeLessThan(-6);
    expect(limiter?.ratio.value).toBeGreaterThanOrEqual(12);
    expect(limiter?.knee.value).toBe(0);
    expect(limiter?.attack.value).toBeLessThanOrEqual(0.003);
    // A slider's position is squared, so that equal steps sound like equal steps.
    expect(master.gain.value).toBeCloseTo(0.64);
    expect(music.gain.value).toBeCloseTo(0.25);
    expect(sfx.gain.value).toBe(1);
    expect(info()['audio.state']).toBe('running');
    expect(info()['audio.master']).toBeCloseTo(0.64);
  });

  it('follows the sliders with a short glide, and is silent at zero', () => {
    const { engine, audio, buses } = listening();
    audio.unlock();
    engine.currentTime = 4;
    audio.setVolumes({ master: 0.5, music: 0, sfx: 0.2 });
    const { master, music, sfx } = buses();
    expect(master.gain.events.at(-1)).toEqual(['target', 0.25, 4]);
    expect(music.gain.events.at(-1)).toEqual(['target', 0, 4]);
    expect(sfx.gain.events.at(-1)?.[1]).toBeCloseTo(0.04);
  });

  it('plays a sound as its voices, into the effects, a moment from now', () => {
    const { engine, audio, info, buses } = listening();
    audio.unlock();
    engine.currentTime = 2;
    audio.play('confirm');
    const { sfx } = buses();
    expect(engine.oscillators.map((oscillator) => oscillator.frequency.value)).toEqual([660, 880]);
    const [first, second] = engine.oscillators.map((oscillator) => oscillator.startedAt ?? 0);
    expect(first).toBeCloseTo(2.01);
    expect(second).toBeCloseTo(2.08);
    for (const oscillator of engine.oscillators) {
      // Through its own envelope and straight into the effects.
      expect(engine.wayOut(oscillator)[1]).toBe(sfx);
      expect(oscillator.stoppedAt).toBeGreaterThan(oscillator.startedAt ?? 0);
    }
    expect(info()['audio.played']).toBe(1);
  });

  it('makes steps and breath of noise through a filter, cut from one second of it', () => {
    const { engine, audio, buses } = listening();
    audio.unlock();
    // The wind is the first source and filter: a long noise of its own.
    const [wind] = engine.sources;
    audio.play('step-earth');
    const [, step] = engine.sources;
    const [, filter] = engine.filters;
    expect(step?.buffer).toBe(wind?.buffer);
    expect(step?.buffer?.getChannelData(0)).toHaveLength(engine.sampleRate);
    expect(step?.loop).toBe(true);
    expect([filter?.type, filter?.frequency.value]).toEqual(['lowpass', 800]);
    expect(engine.wayOut(step ?? wind ?? engine.destination)[2]).toBe(buses().sfx);
    // And a small thud of a note with it.
    expect(engine.oscillators).toHaveLength(1);
    // The noise is noise: it goes both ways, and is not all the same.
    const samples = step?.buffer?.getChannelData(0) ?? new Float32Array();
    expect(Math.min(...samples)).toBeLessThan(-0.9);
    expect(Math.max(...samples)).toBeGreaterThan(0.9);
  });

  it('puts a sound to one side, makes it quieter and changes its pitch when asked to', () => {
    const { engine, audio, buses } = listening();
    audio.unlock();
    const before = engine.gains.length;
    audio.play('slap', { pan: -0.5, gain: 0.4, rate: 1.5 });
    const [panner] = engine.panners;
    expect(panner?.pan.value).toBe(-0.5);
    const level = engine.gains[before];
    expect(level?.gain.value).toBe(0.4);
    expect(level && engine.wayOut(level)).toEqual([
      panner,
      buses().sfx,
      ...engine.wayOut(buses().sfx),
    ]);
    // Everything half as high again: its note, and the filter its noise passes.
    expect(engine.oscillators[0]?.frequency.events[0]?.[1]).toBeCloseTo(300 * 1.5);
    expect(engine.filters.at(-1)?.frequency.events[0]?.[1]).toBeCloseTo(1500 * 1.5);
    // Straight ahead and as loud as written needs neither.
    audio.play('tick');
    expect(engine.panners).toHaveLength(1);
    // What would be too quiet to hear is not played at all.
    const played = engine.oscillators.length;
    audio.play('slap', { gain: 0.01 });
    expect(engine.oscillators).toHaveLength(played);
  });

  it('leaves a sound out when too many are sounding already, and takes it again later', () => {
    const { engine, audio, info } = listening();
    audio.unlock();
    // Four voices to a ring of the bell, thirty-two at once at the most.
    for (let ring = 0; ring < 12; ring += 1) audio.play('bell');
    expect(info()).toMatchObject({ 'audio.played': 8, 'audio.dropped': 4, 'audio.voices': 32 });
    engine.currentTime += 1;
    audio.play('bell');
    expect(info()).toMatchObject({ 'audio.played': 9, 'audio.voices': 4 });
  });

  it('fades every voice in and out: nothing starts or ends with a click', () => {
    const { engine, audio } = listening();
    audio.unlock();
    const before = engine.gains.length;
    audio.play('lose');
    for (const [index, oscillator] of engine.oscillators.entries()) {
      const envelope = engine.gains[before + index];
      const [first, loudest, , last] = envelope?.gain.events ?? [];
      expect(first?.[1]).toBe(0);
      expect(loudest?.[1]).toBeGreaterThan(0.1);
      expect(last).toEqual(['linear', 0, oscillator.stoppedAt]);
      // This one slides down, like a sigh.
      expect(oscillator.frequency.events).toHaveLength(2);
    }
  });

  it('keeps the tune scheduled a little ahead of the clock, note after note', () => {
    const { engine, audio, buses } = listening();
    audio.unlock();
    const { tune, village } = buses();
    audio.update();
    const notes = () => engine.oscillators.filter((each) => engine.wayOut(each)[1] === tune);
    const first = notes().length;
    expect(first).toBeGreaterThan(0);
    // Nothing is scheduled twice: without the clock moving, nothing more is.
    audio.update();
    expect(notes()).toHaveLength(first);

    for (let tick = 0; tick < 100; tick += 1) {
      engine.currentTime += 0.1;
      audio.update();
    }
    const starts = notes().map((oscillator) => oscillator.startedAt ?? 0);
    // Ten seconds are one round of the tune: its 32 steps, and never further ahead than planned.
    expect(Math.max(...starts)).toBeLessThan(engine.currentTime + 0.45);
    expect(Math.max(...starts)).toBeGreaterThan(engine.currentTime);
    const steps = new Set(starts.map((start) => start.toFixed(4)));
    expect(steps.size).toBeGreaterThanOrEqual(24);
    expect(steps.size).toBeLessThanOrEqual(34);
    // Everything else that sounded by itself in that time is the village.
    const others = engine.oscillators.filter((each) => !notes().includes(each));
    expect(others.every((each) => engine.wayOut(each).includes(village))).toBe(true);
  });

  it('has the village around it all: wind that swells and falls, and a bird now and then', () => {
    const { engine, audio, buses } = listening();
    audio.unlock();
    const { village, tune } = buses();
    const [wind] = engine.sources;
    const [filter] = engine.filters;
    expect([wind?.loop, wind?.startedAt, filter?.type]).toEqual([true, 0, 'bandpass']);
    const windGain = wind && engine.wayOut(wind)[1];
    expect(windGain).toBeInstanceOf(FakeGain);
    expect(wind && engine.wayOut(wind)[2]).toBe(village);
    if (!(windGain instanceof FakeGain)) throw new Error('No wind');
    expect(windGain.gain.value).toBe(AMBIENCE.wind.level);

    for (let tick = 0; tick < 600; tick += 1) {
      engine.currentTime += 0.1;
      audio.update();
    }
    // A minute of it: the wind has swelled a few times, never beyond what it may.
    const swells = windGain.gain.events
      .filter(([how]) => how === 'linear')
      .map(([, value]) => value);
    expect(swells.length).toBeGreaterThanOrEqual(10);
    expect(Math.max(...swells)).toBeLessThanOrEqual(AMBIENCE.wind.level + AMBIENCE.wind.swell);
    // And birds have sung: between eight and twenty-four times, to the left and to the right.
    const birds = engine.panners.filter((panner) => engine.wayOut(panner)[0] === village);
    expect(birds.length).toBeGreaterThanOrEqual(8);
    expect(birds.length).toBeLessThanOrEqual(24);
    const sides = birds.map(({ pan }) => Math.sign(pan.value));
    expect(new Set(sides).size).toBeGreaterThan(1);
    expect(tune.gain.value).toBe(0);
  });

  it('has the tune and the village stand back while a dog is about, and come forward again', () => {
    const { engine, audio, buses } = listening();
    audio.unlock();
    const { tune, village, sfx } = buses();
    engine.currentTime = 3;
    audio.setTension(1);
    for (const bus of [tune, village]) {
      const [how, level] = bus.gain.events.at(-1) ?? [];
      expect(how).toBe('target');
      expect(level).toBeCloseTo(AMBIENCE.ducked);
    }
    // The dog itself is as loud as ever.
    expect(sfx.gain.events).toHaveLength(0);
    const told = tune.gain.events.length;
    audio.setTension(1);
    expect(tune.gain.events).toHaveLength(told);
    audio.setTension(0);
    expect(tune.gain.events.at(-1)?.slice(0, 2)).toEqual(['target', 1]);
  });

  it('plays the band at the feast as music, in time with whoever dances to it', () => {
    const { engine, audio, buses } = listening();
    audio.unlock();
    const file = new Uint8Array(readFileSync('public/assets/audio/feast.wav')).buffer;
    audio.addRecordings(new Map([['feast', file]] as const));
    const { tune, music } = buses();
    /** The clock of the play, which stands still while the game is paused. */
    let time = 12;
    const pass = (seconds: number, playing = true): void => {
      for (let i = 0; i < seconds * 10; i += 1) {
        engine.currentTime += 0.1;
        if (playing) time += 0.1;
        if (playing) audio.play('feast', { gain: 0.5, held: true, from: time });
        audio.update();
      }
    };
    const bands = () => engine.sources.filter(({ buffer }) => buffer?.duration !== 1);
    pass(3);
    expect(bands()).toHaveLength(1);
    expect(bands()[0]?.offset).toBeCloseTo(12.1);
    const source = bands()[0];
    if (!source) throw new Error('No band');
    // Whoever has turned music off does not hear it; and one tune at a time is enough.
    expect(engine.wayOut(source)).toContain(music);
    expect(tune.gain.value).toBeCloseTo(AMBIENCE.hushed);
    // After a pause the people on the screen are where they were, and so is the band.
    pass(4, false);
    pass(1);
    expect(bands()).toHaveLength(2);
    expect(source.stoppedAt).not.toBeNull();
    expect(bands()[1]?.offset).toBeCloseTo(15.1);
    pass(5);
    expect(bands()).toHaveLength(2);
  });

  it('has no bird sing while it rains, but one again after it', () => {
    const { engine, audio, buses } = listening();
    audio.unlock();
    const file = new Uint8Array(readFileSync('public/assets/audio/rain.wav')).buffer;
    audio.addRecordings(new Map([['rain', file]] as const));
    const { village } = buses();
    const birds = (): number =>
      engine.panners.filter((panner) => engine.wayOut(panner)[0] === village).length;
    const pass = (seconds: number, rains: boolean): void => {
      for (let tick = 0; tick < seconds * 10; tick += 1) {
        engine.currentTime += 0.1;
        if (rains) audio.play('rain', { gain: 1, held: true });
        audio.update();
      }
    };
    pass(20, false);
    expect(birds()).toBeGreaterThan(0);
    pass(1, true);
    const before = birds();
    pass(60, true);
    expect(birds()).toBe(before);
    pass(30, false);
    expect(birds()).toBeGreaterThan(before);
  });

  it('has a sound go on for as long as it is asked for, while the tune falls back for it', () => {
    const { engine, audio, buses, info } = listening();
    audio.unlock();
    const read = (name: string) =>
      new Uint8Array(readFileSync(`public/assets/audio/${name}.wav`)).buffer;
    audio.addRecordings(
      new Map([
        ['chant', read('chant')],
        ['recital', read('recital')],
      ] as const),
    );
    const { tune, village, sfx } = buses();
    // Children who read aloud are no tune of their own: this one plays on.
    const untouched = tune.gain.value;
    for (let i = 0; i < 10; i += 1) {
      engine.currentTime += 0.1;
      audio.play('recital', { gain: 1, held: true });
      audio.update();
    }
    expect([info()['audio.held'], tune.gain.value]).toEqual([0, untouched]);
    const before = engine.sources.length;
    /** Asks as the play does, ten times a second; the game's own clock runs on with it. */
    const pass = (seconds: number, gain: number | null, pan = 0): void => {
      for (let i = 0; i < seconds * 10; i += 1) {
        engine.currentTime += 0.1;
        if (gain !== null) audio.play('chant', { gain, pan, held: true });
        audio.update();
      }
    };
    const held = () => engine.sources.filter(({ buffer }) => buffer?.duration !== 1).slice(-1)[0];
    pass(4, 0.5, -0.4);
    // One source that goes round, however often it is asked for, on its side and under effects.
    const source = held();
    if (!source) throw new Error('Nothing is held');
    expect(engine.sources.slice(before).filter(({ loop }) => loop)).toContain(source);
    expect(engine.sources.filter(({ buffer }) => buffer === source.buffer)).toHaveLength(1);
    expect(source.loop).toBe(true);
    const [loudness, panner, bus] = engine.wayOut(source);
    expect(bus).toBe(sfx);
    if (!(loudness instanceof FakeGain) || !(panner instanceof FakePanner))
      throw new Error('No way');
    expect(loudness.gain.value).toBeCloseTo(0.5 * RECORDINGS.chant);
    expect(panner.pan.value).toBeCloseTo(-0.4);
    expect(info()['audio.held']).toBeCloseTo(0.5);
    // The nearer it is, the further the tune falls back; the wind and the birds stay.
    pass(1, 1);
    expect(tune.gain.value).toBeCloseTo(AMBIENCE.hushed);
    expect(village.gain.value).toBe(1);
    // Nobody asks any more, e.g. because the game is paused: it fades, and the tune comes back.
    pass(1, null);
    expect(loudness.gain.events.at(-1)?.slice(0, 2)).toEqual(['target', 0]);
    expect(tune.gain.value).toBeCloseTo(1);
    expect(source.stoppedAt).toBeNull();
    // Asked for again soon, it is where it was; after a long while it has been given up.
    pass(1, 1);
    expect(engine.sources.filter(({ buffer }) => buffer === source.buffer)).toHaveLength(1);
    pass(25, null);
    expect(source.stoppedAt).not.toBeNull();
    pass(0.2, 1);
    expect(engine.sources.filter(({ buffer }) => buffer === source.buffer)).toHaveLength(2);
  });

  it('stops with the page: nothing plays into a hidden tab, and the tune goes on from now', () => {
    const { engine, audio } = listening();
    audio.unlock();
    audio.update();
    audio.setAwake(false);
    expect(engine.state).toBe('suspended');
    const before = engine.oscillators.length;
    audio.play('chime');
    audio.update();
    // A press while hidden does not wake it either.
    audio.unlock();
    expect(engine.oscillators).toHaveLength(before);

    engine.currentTime += 60;
    audio.setAwake(true);
    expect(engine.state).toBe('running');
    audio.update();
    const late = engine.oscillators.slice(before).map((oscillator) => oscillator.startedAt ?? 0);
    expect(Math.min(...late)).toBeGreaterThanOrEqual(engine.currentTime);
  });

  it('says how loud it is, for whoever measures', () => {
    const { engine, audio, info } = listening();
    audio.unlock();
    expect(info()['audio.level']).toBe(0);
    const [meter] = engine.analysers;
    if (!meter) throw new Error('No meter was made');
    meter.level = 0.5;
    expect(info()['audio.level']).toBeCloseTo(0.5);
    // One meter, however often it is read.
    info();
    expect(engine.analysers).toHaveLength(1);
  });

  it.each([
    ['there is no Web Audio', () => null],
    [
      'the browser refuses to make one',
      () => {
        throw new Error('NotAllowed');
      },
    ],
  ])('stays silent, and fails nothing, where %s', (_, create) => {
    const audio = new AudioSystem(create);
    audio.unlock();
    audio.unlock();
    audio.setVolumes({ master: 1, music: 1, sfx: 1 });
    audio.play('win');
    audio.setTension(1);
    audio.update();
    audio.setAwake(false);
    const info: Record<string, number | string | boolean> = {};
    audio.describe(info);
    expect(info).toMatchObject({ 'audio.state': 'unavailable', 'audio.played': 0 });
    audio.dispose();
  });

  it('lets go of the engine when it is disposed of', () => {
    const { engine, audio } = listening();
    audio.unlock();
    audio.dispose();
    expect(engine.state).toBe('closed');
    expect(audio.running).toBe(false);
  });
});

describe('the sounds themselves', () => {
  const cues = Object.entries(SOUND_CUES) as [SynthesisedCue, readonly Voice[]][];

  it('are short and soft: no sound is a bang, whatever the volume is set to', () => {
    expect(cues.length).toBeGreaterThanOrEqual(20);
    // The story's wind and loudspeaker are heard once, and nobody hurries a flute, a temple bell or
    // somebody who sleeps.
    const slow = ['gust', 'loudspeaker', 'flute', 'temple-bell', 'snore'];
    // A wave rolls in, breaks, and runs all the way up the sand and back.
    const longest = (name: string): number =>
      name === 'surf' ? 4.5 : slow.includes(name) ? 2.5 : 0.9;
    for (const [name, voices] of cues) {
      expect(voices.length, name).toBeGreaterThanOrEqual(1);
      expect(voices.length, name).toBeLessThanOrEqual(4);
      for (const voice of voices) {
        expect(voice.at + voice.duration, name).toBeLessThan(longest(name));
        expect(voice.level, name).toBeGreaterThan(0);
        // A filter lets through a part of the noise only: a hiss of 0.3 peaks at 0.14.
        expect(voice.level, name).toBeLessThanOrEqual('noise' in voice ? 0.3 : 0.25);
        // What a phone's speaker can play, and nothing that whistles.
        expect(voice.frequency, name).toBeGreaterThanOrEqual(80);
        expect(voice.frequency, name).toBeLessThanOrEqual(4500);
      }
      // At the moment any of its voices begins, what is still ringing of the others adds to it:
      // even so a sound stays well below full scale. A voice dies away to a fiftieth by its end.
      const ringing = (voice: Voice, time: number): number => {
        const age = (time - voice.at) / voice.duration;
        return age < 0 || age > 1 ? 0 : voice.level * 0.02 ** age;
      };
      for (const { at } of voices) {
        const together = voices.reduce((sum, voice) => sum + ringing(voice, at), 0);
        expect(together, name).toBeLessThanOrEqual(0.45);
      }
    }
  });

  it('give a step on each ground a sound of its own', () => {
    const steps = ['step-stone', 'step-earth', 'step-grass', 'step-wood', 'step-sand'] as const;
    const written = steps.map((step) => JSON.stringify(SOUND_CUES[step]));
    expect(new Set(written).size).toBe(steps.length);
    // Grass is the quietest to walk on, stone the brightest.
    const loudest = (cue: SynthesisedCue): number =>
      Math.max(...SOUND_CUES[cue].map(({ level }) => level));
    expect(loudest('step-grass')).toBeLessThan(loudest('step-earth'));
    for (const bird of AMBIENCE.birds.cues) expect(SOUND_CUES[bird].length).toBeGreaterThan(1);
    // The village is a backdrop: the wind is far below any step.
    expect(AMBIENCE.wind.level + AMBIENCE.wind.swell).toBeLessThan(0.1);
  });

  it('have a tune of four bars in which every bar begins with a bass note', () => {
    const { melody, bass, block, step, levels } = MUSIC;
    expect([melody.length, bass.length]).toEqual([32, 32]);
    for (let bar = 0; bar < 4; bar += 1) expect(bass[bar * 8]).toBeGreaterThan(0);
    expect(melody.filter((note) => note > 0).length).toBeGreaterThan(16);
    expect(block.every((offBeat) => offBeat % 2 === 0 && offBeat % 4 !== 0)).toBe(true);
    // A round lasts ten seconds, and the tune stays behind the effects.
    expect(step * melody.length).toBe(10);
    expect(Math.max(...Object.values(levels))).toBeLessThanOrEqual(0.25);
  });
});

describe('what makes the game heard', () => {
  afterEach(() => {
    vi.useRealTimers();
    document.body.replaceChildren();
  });

  function wired() {
    vi.useFakeTimers();
    const audio = {
      unlock: vi.fn(),
      update: vi.fn(),
      setAwake: vi.fn(),
      setTension: vi.fn(),
      setNight: vi.fn(),
      play: vi.fn(),
    };
    const uiRoot = document.createElement('div');
    uiRoot.innerHTML = `
      <button class="button" id="plain"><svg class="icon"></svg>Sổ tay</button>
      <button class="button" id="enter" data-sound="confirm">Chơi ngay</button>
      <button class="button" id="quiet" data-sound="none">Im</button>
      <button class="button" id="off" disabled>Tiếp tục</button>
      <button class="touch-button" id="jump">Nhảy</button>
      <button class="outfit" id="outfit">Áo</button>
      <input type="range" id="volume" /><input type="checkbox" id="invert" />`;
    document.body.append(uiRoot);
    const hud = createHudStore();
    const status = createGameStore();
    const stop = wireSounds({ audio, uiRoot, hud, status });
    const played = (): SynthesisedCue[] =>
      audio.play.mock.calls.map(([cue]) => cue as SynthesisedCue);
    const click = (selector: string): void => {
      uiRoot.querySelector<HTMLElement>(selector)?.click();
    };
    return { audio, uiRoot, hud, status, stop, played, click };
  }

  it('lets sound start at the first press or key, and keeps the tune going', () => {
    const { audio, stop } = wired();
    expect(audio.unlock).not.toHaveBeenCalled();
    window.dispatchEvent(new Event('pointerdown'));
    window.dispatchEvent(new KeyboardEvent('keydown', { key: 'e' }));
    expect(audio.unlock).toHaveBeenCalledTimes(2);
    vi.advanceTimersByTime(1000);
    expect(audio.update).toHaveBeenCalledTimes(10);

    vi.spyOn(document, 'hidden', 'get').mockReturnValue(true);
    document.dispatchEvent(new Event('visibilitychange'));
    expect(audio.setAwake).toHaveBeenLastCalledWith(false);

    stop();
    vi.advanceTimersByTime(1000);
    window.dispatchEvent(new Event('pointerdown'));
    expect(audio.update).toHaveBeenCalledTimes(10);
    expect(audio.unlock).toHaveBeenCalledTimes(2);
    vi.restoreAllMocks();
  });

  it("has the buttons of the menus tick, each as it says, and the game's own stay silent", () => {
    const { played, click, uiRoot } = wired();
    click('#plain');
    // A press on the icon inside a button is a press on the button.
    uiRoot.querySelector('#plain .icon')?.dispatchEvent(new MouseEvent('click', { bubbles: true }));
    click('#enter');
    click('#quiet');
    click('#off');
    click('#jump');
    click('#outfit');
    expect(played()).toEqual(['tick', 'tick', 'confirm', 'tick']);
  });

  it('has sliders tick as they move, but not faster than can be told apart', () => {
    const { played, uiRoot } = wired();
    const input = (selector: string, timeStamp: number): void => {
      const event = new Event('input', { bubbles: true });
      Object.defineProperty(event, 'timeStamp', { value: timeStamp });
      uiRoot.querySelector(selector)?.dispatchEvent(event);
    };
    input('#volume', 1000);
    input('#volume', 1030);
    input('#volume', 1060);
    input('#volume', 1100);
    input('#invert', 1500);
    expect(played()).toEqual(['tick', 'tick', 'tick']);
  });

  it('tells the news of the play: a win, a loss, something found; and the pause', () => {
    const { played, hud, status, audio: wiredAudio } = wired();
    const result = { dog: 'Vàng', run: null, score: 100, points: 100, best: 100 };
    const news = { kind: 'place', id: 'shop', points: 10 } as const;
    hud.setHud({ ...EMPTY_HUD, score: 5 });
    hud.setHud({ ...EMPTY_HUD, result: { ...result, outcome: 'escaped-safe' } });
    hud.setHud({ ...EMPTY_HUD, result: { ...result, outcome: 'caught' } });
    // News waits until the outcome has left the screen, and is told once.
    hud.setHud({ ...EMPTY_HUD, news });
    hud.setHud({ ...EMPTY_HUD, news, score: 10 });
    expect(played()).toEqual(['win', 'lose', 'chime']);

    // While a dog warns or a game with one runs, everything else stands back.
    const { audio } = { audio: wiredAudio };
    hud.setHud({ ...EMPTY_HUD, warning: { dog: 'Vàng', teased: false } });
    expect(audio.setTension).toHaveBeenLastCalledWith(1);
    hud.setHud({ ...EMPTY_HUD, encounter: { kind: 'escape', dog: 'Vàng', secondsLeft: 9 } });
    expect(audio.setTension).toHaveBeenLastCalledWith(1);
    hud.setHud(EMPTY_HUD);
    expect(audio.setTension).toHaveBeenLastCalledWith(0);

    status.setStatus({ phase: 'title' });
    status.setStatus({ phase: 'running' });
    status.setStatus({ phase: 'paused' });
    status.setStatus({ phase: 'running' });
    status.setStatus({ phase: 'recovering' });
    status.setStatus({ phase: 'paused' });
    expect(played().slice(3)).toEqual(['pause']);
  });
});
