import {
  AUTO_QUALITY,
  QUALITY_LEVELS,
  QUALITY_PRESETS,
  type GraphicsQuality,
  type QualityLevel,
  type QualityPreset,
} from '../../data/settings';

/**
 * Decides the level of quality that is drawn with. A level the player chose is used as it is.
 * `auto` starts at a level that suits the device and goes down a step whenever frames come too
 * slowly for a while. After a good while without trouble it tries the next level up again, so
 * that a machine that was busy for a moment does not stay low for the whole visit; each try that
 * fails doubles the wait before the next, so that a machine that cannot do better is asked less
 * and less often.
 */
export class QualityDirector {
  readonly #apply: (preset: QualityPreset) => void;
  readonly #start: QualityLevel;
  readonly #listeners = new Set<() => void>();
  #auto = false;
  #level: QualityLevel;
  #seconds = 0;
  #frames = 0;
  #settling = 0;
  /** Seconds in a row without trouble, and how many of them a try at the next level takes. */
  #untroubled = 0;
  #wait: number = AUTO_QUALITY.raiseAfter;

  /** `start` is where `auto` begins: lower on a phone than on a desk. */
  constructor(apply: (preset: QualityPreset) => void, start: QualityLevel) {
    this.#apply = apply;
    this.#start = start;
    this.#level = start;
  }

  /** The level in use now. */
  readonly getSnapshot = (): QualityLevel => this.#level;

  readonly subscribe = (listener: () => void): (() => void) => {
    this.#listeners.add(listener);
    return () => {
      this.#listeners.delete(listener);
    };
  };

  /** What the player chose in the settings. Choosing `auto` again starts it over. */
  choose(quality: GraphicsQuality): void {
    this.#auto = quality === 'auto';
    this.#untroubled = 0;
    this.#wait = AUTO_QUALITY.raiseAfter;
    this.#restartMeasuring();
    this.#use(quality === 'auto' ? this.#start : quality);
  }

  /** One drawn frame, and how long it took in seconds. */
  frame(seconds: number): void {
    const { window, minFps, fastFps, longestFrame, longestWait } = AUTO_QUALITY;
    if (!this.#auto || seconds <= 0 || seconds > longestFrame) return;
    if (this.#settling > 0) {
      this.#settling -= seconds;
      return;
    }
    this.#seconds += seconds;
    this.#frames += 1;
    if (this.#seconds < window) return;
    const fps = this.#frames / this.#seconds;
    const watched = this.#seconds;
    const at = QUALITY_LEVELS.indexOf(this.#level);
    const [lower, higher] = [QUALITY_LEVELS[at - 1], QUALITY_LEVELS[at + 1]];
    this.#seconds = 0;
    this.#frames = 0;
    if (fps < minFps) {
      this.#untroubled = 0;
      if (!lower) return;
      // This level is too much, for now: the next try at it is further off.
      this.#wait = Math.min(this.#wait * 2, longestWait);
      this.#use(lower);
      return;
    }
    this.#untroubled = fps >= fastFps ? this.#untroubled + watched : 0;
    if (higher && this.#untroubled >= this.#wait) {
      this.#untroubled = 0;
      this.#use(higher);
    }
  }

  #restartMeasuring(): void {
    this.#seconds = 0;
    this.#frames = 0;
    this.#settling = AUTO_QUALITY.settle;
  }

  #use(level: QualityLevel): void {
    this.#apply(QUALITY_PRESETS[level]);
    if (level === this.#level) return;
    // A change costs frames itself: nothing is measured until the picture has settled.
    this.#restartMeasuring();
    this.#level = level;
    for (const listener of this.#listeners) listener();
  }
}
