import type { TetMode } from './tet';

/** How good the picture is. `auto` picks a level and lowers it when frames come too slowly. */
export const GRAPHICS_QUALITIES = ['auto', 'low', 'medium', 'high'] as const;
export type GraphicsQuality = (typeof GRAPHICS_QUALITIES)[number];

/** The levels `auto` chooses between. */
export const QUALITY_LEVELS = ['low', 'medium', 'high'] as const;
export type QualityLevel = (typeof QUALITY_LEVELS)[number];

export const JOYSTICK_SIZES = ['small', 'medium', 'large'] as const;
export type JoystickSize = (typeof JOYSTICK_SIZES)[number];

/** Languages the game can be played in. The first is the one it opens in. */
export const LANGUAGES = ['vi', 'en'] as const;
export type Language = (typeof LANGUAGES)[number];

/** Where the settings are kept in the browser's storage, beside the save and independent of it. */
export const SETTINGS_KEY = 'choc-cho.settings';

/**
 * What the player has set. It is about the device and the person at it, not about how far the
 * game has got, so it is stored apart from the progress and survives erasing that.
 */
export interface GameSettings {
  /** Volumes from 0 (silent) to 1. Music and effects are both under the master volume. */
  readonly masterVolume: number;
  readonly musicVolume: number;
  readonly sfxVolume: number;
  /** How fast the camera turns, as a factor of the speed the game was tuned for. */
  readonly sensitivity: number;
  /** Whether pushing the mouse or the finger up looks down. */
  readonly invertY: boolean;
  readonly graphicsQuality: GraphicsQuality;
  readonly language: Language;
  /** Whether the HUD lists the keys while playing. Prompts and the pause menu say them anyway. */
  readonly controlHints: boolean;
  readonly joystickSize: JoystickSize;
  /** Whether it is Tết in the village: by the calendar, always or never. */
  readonly tet: TetMode;
}

export const DEFAULT_SETTINGS: GameSettings = {
  masterVolume: 0.8,
  musicVolume: 0.6,
  sfxVolume: 0.8,
  sensitivity: 1,
  invertY: false,
  graphicsQuality: 'auto',
  language: 'vi',
  controlHints: true,
  joystickSize: 'medium',
  tet: 'auto',
};

export const SETTINGS_LIMITS = {
  volume: { min: 0, max: 1, step: 0.05 },
  sensitivity: { min: 0.4, max: 2, step: 0.1 },
} as const;

/** The joystick's size as a factor of the one the layouts were made for. */
export const JOYSTICK_SCALES: Readonly<Record<JoystickSize, number>> = {
  small: 0.85,
  medium: 1,
  large: 1.2,
};

/** What a level of quality costs and shows. */
export interface QualityPreset {
  readonly level: QualityLevel;
  /** Most device pixels drawn per CSS pixel. */
  readonly pixelRatio: number;
  /** Side of the sun's shadow map in texels; 0 draws no shadows at all. */
  readonly shadowMapSize: number;
  /** How far the world is drawn, in meters. The haze thickens towards it, so nothing pops up. */
  readonly viewDistance: number;
  /** People, dogs and things that lie about are drawn with their outline up to this far away. */
  readonly outlineDistance: number;
  /** The share of the grass and flowers that is drawn. */
  readonly grass: number;
  /** Up to here round the player every clump of rice stands by itself, in meters. */
  readonly rice: number;
  /** Up to here round the player grass stands blade by blade, in meters; 0 for none. */
  readonly lawn: number;
}

export const QUALITY_PRESETS: Readonly<Record<QualityLevel, QualityPreset>> = {
  low: {
    level: 'low',
    pixelRatio: 1,
    shadowMapSize: 0,
    viewDistance: 72,
    outlineDistance: 12,
    grass: 0.4,
    rice: 9,
    lawn: 0,
  },
  medium: {
    level: 'medium',
    pixelRatio: 1.5,
    shadowMapSize: 1024,
    viewDistance: 88,
    outlineDistance: 22,
    grass: 0.75,
    rice: 14,
    lawn: 10,
  },
  high: {
    level: 'high',
    pixelRatio: 2,
    shadowMapSize: 2048,
    viewDistance: 104,
    outlineDistance: 36,
    grass: 1,
    rice: 20,
    lawn: 16,
  },
};

/** How `auto` decides. Times are seconds. */
export const AUTO_QUALITY = {
  /** Frames are averaged over this long before anything is decided. */
  window: 3,
  /** Below this many frames a second the level goes down one step. */
  minFps: 45,
  /** After a change nothing is measured for this long: the change itself costs frames. */
  settle: 2,
  /** A frame longer than this is a hitch or a hidden tab, and says nothing about the level. */
  longestFrame: 0.25,
  /** At this many frames a second or more, the level in use is no trouble at all. */
  fastFps: 55,
  /**
   * After this long without trouble the next level up is tried. Every time a level tried proves
   * too much, the wait before the next try doubles, up to `longestWait`.
   */
  raiseAfter: 20,
  longestWait: 320,
} as const;
