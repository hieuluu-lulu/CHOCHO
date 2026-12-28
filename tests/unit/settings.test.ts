import { describe, expect, it, vi } from 'vitest';
import { wirePreferences } from '../../src/app/wirePreferences';
import {
  AUTO_QUALITY,
  DEFAULT_SETTINGS,
  QUALITY_PRESETS,
  type QualityPreset,
} from '../../src/data/settings';
import { QualityDirector } from '../../src/game/rendering/QualityDirector';
import { SAVE_KEY, SaveStore } from '../../src/game/save/SaveStore';
import { readSettings, SETTINGS_KEY, SettingsStore } from '../../src/game/settings/SettingsStore';
import { ProgressSystem } from '../../src/game/systems/ProgressSystem';
import { createFakeStorage } from './fakeStorage';

const stored = (settings: object): string => JSON.stringify({ version: 1, settings });

describe('the settings', () => {
  it('start as the game was tuned, and stay the same object until one changes', () => {
    const settings = new SettingsStore(createFakeStorage().storage);
    expect(settings.getSnapshot()).toEqual(DEFAULT_SETTINGS);
    expect(settings.getSnapshot()).toBe(settings.getSnapshot());
    expect(DEFAULT_SETTINGS).toMatchObject({ graphicsQuality: 'auto', language: 'vi' });
  });

  it('hold at once, are told once, and are there on the next visit', () => {
    const { storage, items } = createFakeStorage();
    const settings = new SettingsStore(storage);
    const listener = vi.fn();
    const stop = settings.subscribe(listener);
    const before = settings.getSnapshot();
    settings.update({ sensitivity: 1.5, invertY: true });
    expect(listener).toHaveBeenCalledOnce();
    expect(settings.getSnapshot()).toEqual({
      ...DEFAULT_SETTINGS,
      sensitivity: 1.5,
      invertY: true,
    });
    expect(settings.getSnapshot()).not.toBe(before);
    expect(JSON.parse(items.get(SETTINGS_KEY) ?? '')).toEqual({
      version: 1,
      settings: settings.getSnapshot(),
    });
    expect(new SettingsStore(storage).getSnapshot()).toEqual(settings.getSnapshot());

    // The same again is no change: nothing is written and nobody is told.
    const write = vi.spyOn(storage, 'setItem');
    settings.update({ sensitivity: 1.5 });
    expect(write).not.toHaveBeenCalled();
    expect(listener).toHaveBeenCalledOnce();
    stop();
    settings.update({ sensitivity: 1 });
    expect(listener).toHaveBeenCalledOnce();
  });

  it('keep every value within what the game can use', () => {
    const settings = new SettingsStore(null);
    settings.update({ masterVolume: 7, musicVolume: -1, sensitivity: 0, sfxVolume: Number.NaN });
    expect(settings.getSnapshot()).toMatchObject({
      masterVolume: 1,
      musicVolume: 0,
      sensitivity: 0.4,
      sfxVolume: DEFAULT_SETTINGS.sfxVolume,
    });
    settings.update({ sensitivity: 99 });
    expect(settings.getSnapshot().sensitivity).toBe(2);
  });

  it('read whatever is stored leniently: what makes no sense falls back, the rest is kept', () => {
    const odd = stored({
      masterVolume: 0.3,
      musicVolume: 'loud',
      sensitivity: 1.2,
      invertY: 'yes',
      graphicsQuality: 'ultra',
      language: 'tlh',
      controlHints: false,
      joystickSize: 'large',
      somethingNew: 1,
    });
    expect(readSettings(odd)).toEqual({
      ...DEFAULT_SETTINGS,
      masterVolume: 0.3,
      sensitivity: 1.2,
      controlHints: false,
      joystickSize: 'large',
    });
    for (const text of ['', '{', 'null', '[]', '42', '{"version":1}', stored([1, 2])]) {
      expect(readSettings(text), text).toEqual(DEFAULT_SETTINGS);
    }
    expect(readSettings(null)).toBe(DEFAULT_SETTINGS);
  });

  it('last as long as the page where the browser stores nothing, and never fail', () => {
    const { storage, state } = createFakeStorage({ [SETTINGS_KEY]: stored({ invertY: true }) });
    state.failing = true;
    const settings = new SettingsStore(storage);
    // What cannot be read is not there.
    expect(settings.getSnapshot()).toEqual(DEFAULT_SETTINGS);
    settings.update({ masterVolume: 0.5 });
    expect(settings.getSnapshot().masterVolume).toBe(0.5);
    const none = new SettingsStore(null);
    none.update({ controlHints: false });
    expect(none.getSnapshot().controlHints).toBe(false);
  });

  it('are kept apart from the progress: erasing that leaves them as they are', () => {
    const { storage, items } = createFakeStorage();
    const settings = new SettingsStore(storage);
    const progress = new ProgressSystem({ store: new SaveStore(storage) });
    settings.update({ graphicsQuality: 'low' });
    progress.discover('shop');
    expect([...items.keys()].sort()).toEqual([SAVE_KEY, SETTINGS_KEY]);
    progress.reset();
    expect([...items.keys()]).toEqual([SETTINGS_KEY]);
    expect(new SettingsStore(storage).getSnapshot().graphicsQuality).toBe('low');
    // Nothing about the person who plays: ten values the game itself defines.
    expect(Object.keys(settings.getSnapshot())).toHaveLength(10);
  });
});

describe('the quality that is drawn with', () => {
  function directing(start: 'medium' | 'high' = 'high') {
    const applied: QualityPreset[] = [];
    const director = new QualityDirector((preset) => applied.push(preset), start);
    /** Frames at a steady rate, for a time in seconds. */
    const run = (fps: number, seconds: number): void => {
      for (let i = 0; i < Math.round(fps * seconds); i += 1) director.frame(1 / fps);
    };
    const levels = (): string[] => applied.map(({ level }) => level);
    return { director, applied, run, levels };
  }
  const { window, settle, raiseAfter, longestWait } = AUTO_QUALITY;

  it('is the level the player chose, however slowly frames come', () => {
    const { director, run, levels } = directing();
    director.choose('medium');
    run(10, 30);
    expect(levels()).toEqual(['medium']);
    expect(director.getSnapshot()).toBe('medium');
    director.choose('low');
    director.choose('high');
    expect(levels()).toEqual(['medium', 'low', 'high']);
  });

  it('starts "auto" where the device suggests, and stays while frames are merely good enough', () => {
    const { director, run, levels } = directing('medium');
    director.choose('auto');
    expect(levels()).toEqual(['medium']);
    run(50, 120);
    expect(levels()).toEqual(['medium']);
    // A device that has frames to spare gets the better picture.
    run(60, raiseAfter + window * 2);
    expect(director.getSnapshot()).toBe('high');
  });

  it('lowers "auto" a step at a time while frames come slowly, down to the lowest', () => {
    const { director, run, levels } = directing();
    const listener = vi.fn();
    director.subscribe(listener);
    director.choose('auto');
    // Nothing is decided before the picture has settled and been watched for a while.
    run(30, settle + window - 0.5);
    expect(levels()).toEqual(['high']);
    run(30, 1);
    expect(levels()).toEqual(['high', 'medium']);
    expect(listener).toHaveBeenCalledOnce();
    run(30, settle + window + 0.5);
    expect(levels()).toEqual(['high', 'medium', 'low']);
    // There is nothing below low.
    run(30, 60);
    expect(director.getSnapshot()).toBe('low');
    expect(listener).toHaveBeenCalledTimes(2);
    // Choosing "auto" again starts it over.
    director.choose('auto');
    expect(director.getSnapshot()).toBe('high');
  });

  it('tries the next level up again after a good while without trouble', () => {
    const { director, run, levels } = directing();
    director.choose('auto');
    // A machine that is busy for a moment.
    run(30, settle + window + 0.5);
    expect(director.getSnapshot()).toBe('medium');
    // Not at once, and not for frames that are merely good enough.
    run(60, 15);
    run(50, 60);
    expect(director.getSnapshot()).toBe('medium');
    // The first try failed once, so the wait is twice what it would have been.
    run(60, raiseAfter * 2 + window * 3);
    expect(levels()).toEqual(['high', 'medium', 'high']);
    run(60, 120);
    expect(director.getSnapshot()).toBe('high');
  });

  it('asks a machine that cannot do better less and less often', () => {
    const { director, applied } = directing('medium');
    director.choose('auto');
    /** Fast at medium and below, too slow at high: seconds until the level changes. */
    const untilChange = (): number => {
      const from = director.getSnapshot();
      for (let frame = 0; frame < 100_000; frame += 1) {
        if (director.getSnapshot() !== from) return frame / 60;
        director.frame(director.getSnapshot() === 'high' ? 1 / 30 : 1 / 60);
      }
      throw new Error('The level never changed');
    };
    const waits: number[] = [];
    for (let attempt = 0; attempt < 6; attempt += 1) {
      waits.push(untilChange());
      // At high it is found out within a few seconds, every time.
      expect(untilChange()).toBeLessThan((settle + window) * 2 + 1);
    }
    // 20 seconds, then 40, 80, 160, 320, and no longer than that.
    waits.slice(1, 5).forEach((wait, index) => {
      expect(wait / (waits[index] ?? NaN)).toBeGreaterThan(1.6);
    });
    expect(waits[5]).toBeLessThan(longestWait + window * 2 + settle + 1);
    expect(waits[0]).toBeLessThan(raiseAfter + window * 2 + settle + 1);
    expect(new Set(applied.map(({ level }) => level))).toEqual(new Set(['medium', 'high']));
  });

  it('takes a hitch or a hidden tab for what it is, not for a slow device', () => {
    const { director, run, levels } = directing();
    director.choose('auto');
    run(60, settle + 1);
    for (let i = 0; i < 40; i += 1) director.frame(0.6);
    director.frame(0);
    director.frame(-1);
    run(60, window);
    expect(levels()).toEqual(['high']);
  });

  it('has a preset for every level, each cheaper than the one above', () => {
    const { low, medium, high } = QUALITY_PRESETS;
    expect(low.shadowMapSize).toBe(0);
    expect(low.pixelRatio).toBeLessThan(medium.pixelRatio);
    expect(medium.pixelRatio).toBeLessThan(high.pixelRatio);
    expect(medium.shadowMapSize).toBeLessThan(high.shadowMapSize);
  });
});

describe('what makes the settings hold', () => {
  it('applies them at once and on every change, and the quality only when it changes', () => {
    const settings = new SettingsStore(null);
    const input = { setLook: vi.fn() };
    const audio = { setVolumes: vi.fn() };
    const quality = { choose: vi.fn() };
    const game = { setTet: vi.fn() };
    const today = (): Date => new Date(2027, 1, 6);
    const stop = wirePreferences({ settings, input, audio, quality, game, today });
    expect(input.setLook).toHaveBeenCalledExactlyOnceWith(1, false);
    expect(audio.setVolumes).toHaveBeenCalledExactlyOnceWith({ master: 0.8, music: 0.6, sfx: 0.8 });
    expect(quality.choose).toHaveBeenCalledExactlyOnceWith('auto');

    settings.update({ sensitivity: 2, invertY: true, sfxVolume: 0 });
    expect(input.setLook).toHaveBeenLastCalledWith(2, true);
    expect(audio.setVolumes).toHaveBeenLastCalledWith({ master: 0.8, music: 0.6, sfx: 0 });
    // "auto" is not started over by a change of something else.
    expect(quality.choose).toHaveBeenCalledOnce();
    settings.update({ graphicsQuality: 'low' });
    expect(quality.choose).toHaveBeenLastCalledWith('low');

    stop();
    settings.update({ sensitivity: 1 });
    expect(input.setLook).toHaveBeenCalledTimes(3);
  });
});
