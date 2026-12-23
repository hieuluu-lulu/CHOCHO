import { afterEach, describe, expect, it, vi } from 'vitest';
import { createGameStore, createHudStore } from '../../src/app/gameStore';
import { wireSounds } from '../../src/app/wireSounds';
import { AudioSystem } from '../../src/game/audio/AudioSystem';
import type { Tone } from '../../src/game/audio/audioEngine';
import { MUSIC, SOUND_CUES, type SoundCue } from '../../src/game/audio/soundCues';
import { EMPTY_HUD } from '../../src/game/GameplayHud';
import { FakeAudioEngine } from './fakeAudio';

function listening() {
  const engine = new FakeAudioEngine();
  const create = vi.fn(() => engine);
  const audio = new AudioSystem(create);
  const info = (): Record<string, number | string | boolean> => {
    const read: Record<string, number | string | boolean> = {};
    audio.describe(read);
    return read;
  };
  return { engine, create, audio, info };
}

describe('what is heard', () => {
  it('is nothing, and costs nothing, before the first press', () => {
    const { create, audio, info } = listening();
    audio.setVolumes({ master: 1, music: 1, sfx: 1 });
    audio.play('tick');
    audio.update();
    expect(create).not.toHaveBeenCalled();
    expect(audio.running).toBe(false);
    expect(info()).toMatchObject({ 'audio.state': 'locked', 'audio.played': 0, 'audio.level': 0 });
  });

  it('starts at a press: three volumes, music and effects both under the master', () => {
    const { engine, create, audio, info } = listening();
    audio.setVolumes({ master: 0.8, music: 0.5, sfx: 1 });
    audio.unlock();
    audio.unlock();
    expect(create).toHaveBeenCalledOnce();
    expect(audio.running).toBe(true);
    const [master, music, sfx] = engine.gains;
    expect(music?.outputs).toEqual([master]);
    expect(sfx?.outputs).toEqual([master]);
    expect(master?.outputs).toEqual([engine.destination]);
    // A slider's position is squared, so that equal steps sound like equal steps.
    expect(master?.gain.value).toBeCloseTo(0.64);
    expect(music?.gain.value).toBeCloseTo(0.25);
    expect(sfx?.gain.value).toBe(1);
    expect(info()['audio.state']).toBe('running');
    expect(info()['audio.master']).toBeCloseTo(0.64);
  });

  it('follows the sliders with a short glide, and is silent at zero', () => {
    const { engine, audio } = listening();
    audio.unlock();
    engine.currentTime = 4;
    audio.setVolumes({ master: 0.5, music: 0, sfx: 0.2 });
    const [master, music, sfx] = engine.gains;
    expect(master?.gain.events.at(-1)).toEqual(['target', 0.25, 4]);
    expect(music?.gain.events.at(-1)).toEqual(['target', 0, 4]);
    expect(sfx?.gain.events.at(-1)?.[1]).toBeCloseTo(0.04);
  });

  it('plays a sound as its notes, into the effects, a moment from now', () => {
    const { engine, audio, info } = listening();
    audio.unlock();
    engine.currentTime = 2;
    audio.play('confirm');
    const [, , sfx] = engine.gains;
    expect(engine.oscillators.map((oscillator) => oscillator.frequency.value)).toEqual([660, 880]);
    const [first, second] = engine.oscillators.map((oscillator) => oscillator.startedAt ?? 0);
    expect(first).toBeCloseTo(2.01);
    expect(second).toBeCloseTo(2.08);
    for (const oscillator of engine.oscillators) {
      expect(engine.busOf(oscillator)).toBe(sfx);
      // It is stopped, a moment after it has faded out.
      expect(oscillator.stoppedAt).toBeGreaterThan(oscillator.startedAt ?? 0);
    }
    expect(info()['audio.played']).toBe(1);
  });

  it('fades every note in and out: nothing starts or ends with a click', () => {
    const { engine, audio } = listening();
    audio.unlock();
    audio.play('lose');
    for (const [index, oscillator] of engine.oscillators.entries()) {
      // The envelopes are the gains made after the three buses.
      const envelope = engine.gains[3 + index];
      const [first, loudest, , last] = envelope?.gain.events ?? [];
      expect(first?.[1]).toBe(0);
      expect(loudest?.[1]).toBeGreaterThan(0.1);
      expect(last).toEqual(['linear', 0, oscillator.stoppedAt]);
      // This one slides down, like a sigh.
      expect(oscillator.frequency.events).toHaveLength(2);
    }
  });

  it('keeps the tune scheduled a little ahead of the clock, note after note', () => {
    const { engine, audio } = listening();
    audio.unlock();
    const [, music] = engine.gains;
    audio.update();
    const first = engine.oscillators.length;
    expect(first).toBeGreaterThan(0);
    expect(engine.oscillators.every((oscillator) => engine.busOf(oscillator) === music)).toBe(true);
    // Nothing is scheduled twice: without the clock moving, nothing more is.
    audio.update();
    expect(engine.oscillators).toHaveLength(first);

    for (let tick = 0; tick < 100; tick += 1) {
      engine.currentTime += 0.1;
      audio.update();
    }
    const starts = engine.oscillators.map((oscillator) => oscillator.startedAt ?? 0);
    // Ten seconds are one round of the tune: its 32 steps, and never further ahead than planned.
    expect(Math.max(...starts)).toBeLessThan(engine.currentTime + 0.45);
    expect(Math.max(...starts)).toBeGreaterThan(engine.currentTime);
    const steps = new Set(starts.map((start) => start.toFixed(4)));
    expect(steps.size).toBeGreaterThanOrEqual(24);
    expect(steps.size).toBeLessThanOrEqual(34);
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
  it('are short and soft, each a few notes in a range that a phone can play', () => {
    for (const [name, tones] of Object.entries(SOUND_CUES)) {
      const notes: readonly Tone[] = tones;
      expect(notes.length, name).toBeGreaterThanOrEqual(1);
      expect(notes.length, name).toBeLessThanOrEqual(4);
      for (const { frequency, at, duration, level } of notes) {
        expect(frequency, name).toBeGreaterThan(250);
        expect(frequency, name).toBeLessThan(1500);
        expect(at + duration, name).toBeLessThan(0.9);
        // No sudden loud sound, whatever the volume is set to.
        expect(level, name).toBeLessThanOrEqual(0.25);
      }
    }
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
    const audio = { unlock: vi.fn(), update: vi.fn(), setAwake: vi.fn(), play: vi.fn() };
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
    const played = (): SoundCue[] => audio.play.mock.calls.map(([cue]) => cue as SoundCue);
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
    const { played, hud, status } = wired();
    const result = { dog: 'Vàng', score: 100, points: 100, best: 100 };
    const news = { kind: 'place', id: 'shop', points: 10 } as const;
    hud.setHud({ ...EMPTY_HUD, score: 5 });
    hud.setHud({ ...EMPTY_HUD, result: { ...result, outcome: 'escaped-safe' } });
    hud.setHud({ ...EMPTY_HUD, result: { ...result, outcome: 'caught' } });
    // News waits until the outcome has left the screen, and is told once.
    hud.setHud({ ...EMPTY_HUD, news });
    hud.setHud({ ...EMPTY_HUD, news, score: 10 });
    expect(played()).toEqual(['win', 'lose', 'chime']);

    status.setStatus({ phase: 'title' });
    status.setStatus({ phase: 'running' });
    status.setStatus({ phase: 'paused' });
    status.setStatus({ phase: 'running' });
    status.setStatus({ phase: 'recovering' });
    status.setStatus({ phase: 'paused' });
    expect(played().slice(3)).toEqual(['pause']);
  });
});
