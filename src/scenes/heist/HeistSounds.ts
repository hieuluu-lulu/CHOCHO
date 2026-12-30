import type { HeistState } from '../../../shared/sandalHeist';
import type { SoundCue } from '../../game/audio/soundCues';
import type { Spot } from '../../game/navigation/Spot';
import type { HeistPlace } from '../../game/pastimes/heist/HeistPlace';

/** Makes something heard from over there. */
export type Hear = (cue: SoundCue, spot: Spot, gain?: number) => void;

/** Sandals are in the air for so long before they clatter down, and one pair after the other. */
const CLATTER = { basket: 0.46, heap: 1.05, after: 0.15 } as const;
/** So deep in the hole one brushes against twigs, once for every so many meters. */
const BRUSH = { deep: 0.35, every: 0.42 } as const;

interface Clatter {
  readonly spot: Spot;
  wait: number;
}

/**
 * What is heard of lấy lại dép from wherever it happens: somebody else whistles, the hedge rustles,
 * sandals clatter into the basket, or back onto the heap, and a bare foot is stamped into its own.
 */
export class HeistSounds {
  readonly #hear: Hear;
  readonly #place: HeistPlace;
  readonly #clatters: Clatter[] = [];
  /** How far somebody has come through the hole since it has rustled last. */
  #brushed = 0;
  /** What was so a step ago. */
  #whistles = 0;
  #basket = 0;
  #carried = 0;

  constructor(hear: Hear, place: HeistPlace) {
    this.#hear = hear;
    this.#place = place;
  }

  /** One step of the game itself: `self` is the player, whose own whistle is heard anyway. */
  step(
    dt: number,
    state: HeistState | null,
    self: number,
    spotOf: (who: number) => Spot | null,
  ): void {
    const { count, by } = state?.whistles ?? { count: 0, by: null };
    if (count > this.#whistles && by !== null && by !== self) {
      const spot = spotOf(by);
      if (spot) this.#hear('finger-whistle', spot);
    }
    this.#whistles = count;
    const basket = state?.basket.length ?? 0;
    let carried = 0;
    for (const { load } of state?.players ?? []) carried += load.length;
    if (state?.phase === 'heist') {
      this.#drop(basket - this.#basket, this.#place.basket, CLATTER.basket);
      if (basket === this.#basket) this.#drop(this.#carried - carried, this.#middle, CLATTER.heap);
    }
    [this.#basket, this.#carried] = [basket, carried];
    for (const clatter of this.#clatters) {
      clatter.wait -= dt;
      if (clatter.wait > 0) continue;
      this.#hear('slap', clatter.spot, 0.75);
      this.#hear('step-wood', clatter.spot, 0.6);
    }
    while (this.#clatters[0] && this.#clatters[0].wait <= 0) this.#clatters.shift();
  }

  /** Somebody is in the hole, so deep, and gets on at that speed. */
  brush(dt: number, deep: number, speed: number): void {
    if (deep < BRUSH.deep) {
      // The first twig is heard at once.
      this.#brushed = BRUSH.every;
      return;
    }
    this.#brushed += speed * dt;
    if (this.#brushed < BRUSH.every) return;
    this.#brushed = 0;
    this.#hear('leaves', this.#place.hole.inside, 0.8);
  }

  /** Down goes the foot, with its sandal on. */
  stamp(spot: Spot): void {
    this.#hear('slap', spot, 0.6);
  }

  get #middle(): Spot {
    return this.#place.heap[0] ?? this.#place.basket;
  }

  #drop(pairs: number, spot: Spot, wait: number): void {
    for (let pair = 0; pair < pairs; pair += 1)
      this.#clatters.push({ spot, wait: wait + pair * CLATTER.after });
    this.#clatters.sort((one, other) => one.wait - other.wait);
  }
}
