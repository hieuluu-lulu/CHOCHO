import {
  DEFAULT_SETTINGS,
  GRAPHICS_QUALITIES,
  JOYSTICK_SIZES,
  LANGUAGES,
  SETTINGS_KEY,
  SETTINGS_LIMITS,
  type GameSettings,
} from '../../data/settings';
import { TET_MODES } from '../../data/tet';
import type { KeyValueStorage } from '../save/SaveStore';

export { SETTINGS_KEY };
const VERSION = 1;

/**
 * The player's settings: read once, published on every change, and written to the browser's
 * storage, from which the next visit reads them. Whatever is stored is read leniently: each
 * setting that is missing or makes no sense falls back to its default, and nothing here throws.
 * Without storage the settings last as long as the page.
 */
export class SettingsStore {
  readonly #storage: KeyValueStorage | null;
  readonly #listeners = new Set<() => void>();
  #settings: GameSettings;

  constructor(storage: KeyValueStorage | null) {
    this.#storage = storage;
    this.#settings = readSettings(this.#read());
  }

  /** The same object until a setting changes. */
  readonly getSnapshot = (): GameSettings => this.#settings;

  readonly subscribe = (listener: () => void): (() => void) => {
    this.#listeners.add(listener);
    return () => {
      this.#listeners.delete(listener);
    };
  };

  /** Changes some settings. Values out of range are brought into it; unknown ones are ignored. */
  update(change: Partial<GameSettings>): void {
    const next = sanitize({ ...this.#settings, ...change });
    if (isSame(next, this.#settings)) return;
    this.#settings = next;
    this.#write();
    for (const listener of this.#listeners) listener();
  }

  #read(): string | null {
    try {
      return this.#storage?.getItem(SETTINGS_KEY) ?? null;
    } catch {
      return null;
    }
  }

  #write(): void {
    try {
      this.#storage?.setItem(
        SETTINGS_KEY,
        JSON.stringify({ version: VERSION, settings: this.#settings }),
      );
    } catch {
      // Full, or forbidden: the settings hold for this visit.
    }
  }
}

/** Reads stored settings of any shape. Never throws, whatever the text is. */
export function readSettings(text: string | null): GameSettings {
  if (text === null) return DEFAULT_SETTINGS;
  try {
    const stored: unknown = JSON.parse(text);
    if (!isObject(stored) || !isObject(stored.settings)) return DEFAULT_SETTINGS;
    return sanitize(stored.settings);
  } catch {
    return DEFAULT_SETTINGS;
  }
}

/** Settings in which every value is one the game can use. */
function sanitize(value: Readonly<Record<string, unknown>>): GameSettings {
  const { volume, sensitivity } = SETTINGS_LIMITS;
  const fallback = DEFAULT_SETTINGS;
  return {
    masterVolume: within(value.masterVolume, volume, fallback.masterVolume),
    musicVolume: within(value.musicVolume, volume, fallback.musicVolume),
    sfxVolume: within(value.sfxVolume, volume, fallback.sfxVolume),
    sensitivity: within(value.sensitivity, sensitivity, fallback.sensitivity),
    invertY: typeof value.invertY === 'boolean' ? value.invertY : fallback.invertY,
    graphicsQuality: oneOf(value.graphicsQuality, GRAPHICS_QUALITIES, fallback.graphicsQuality),
    language: oneOf(value.language, LANGUAGES, fallback.language),
    controlHints:
      typeof value.controlHints === 'boolean' ? value.controlHints : fallback.controlHints,
    joystickSize: oneOf(value.joystickSize, JOYSTICK_SIZES, fallback.joystickSize),
    tet: oneOf(value.tet, TET_MODES, fallback.tet),
  };
}

function within(value: unknown, limits: { min: number; max: number }, fallback: number): number {
  if (typeof value !== 'number' || !Number.isFinite(value)) return fallback;
  return Math.min(Math.max(value, limits.min), limits.max);
}

function oneOf<T extends string>(value: unknown, known: readonly T[], fallback: T): T {
  return known.find((candidate) => candidate === value) ?? fallback;
}

function isSame(a: GameSettings, b: GameSettings): boolean {
  return (Object.keys(a) as (keyof GameSettings)[]).every((key) => a[key] === b[key]);
}

function isObject(value: unknown): value is Readonly<Record<string, unknown>> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}
