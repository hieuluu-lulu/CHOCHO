import { FLASH, STORM_CONFIG as CONFIG } from '../../data/storm';
import { createRandom } from '../../utils/createRandom';

/** Lightning: when it strikes, how far away, and in which direction it is seen. */
export interface Strike {
  readonly at: number;
  readonly away: number;
  readonly bearing: number;
  /** Which of the bolts it looks like. */
  readonly shape: number;
  /** When the thunder of it gets here. */
  readonly heard: number;
}

/** How a strike is heard: right overhead, close by, or rolling in the distance. */
export type Clap = 'near' | 'mid' | 'far';

export interface StormEvents {
  readonly onFlash?: (strike: Strike) => void;
  readonly onThunder?: (strike: Strike, clap: Clap) => void;
}

/** Up in so many seconds from one hour on, and down again from another. */
const between = (time: number, from: number, up: number, until: number, down: number): number =>
  Math.min(Math.max(Math.min((time - from) / up, (until + down - time) / down), 0), 1);

const ease = (share: number): number => share * share * (3 - 2 * share);

/** All the lightning of a storm; the same for the same seed. */
export function strikesOf(seed: number): readonly Strike[] {
  const random = createRandom(seed * 613 + 5);
  const { first, gap, last, away, overhead } = CONFIG.lightning;
  const { perMeter, longest } = CONFIG.thunder;
  const strikes: Strike[] = [];
  for (let at = first; at < last; at += gap.least + random() * gap.spread) {
    // The closer to the middle of the storm, the closer it strikes.
    const off = Math.min(Math.abs(at - overhead) / overhead, 1);
    const reach = away.near + (away.far - away.near) * off ** 1.6;
    const meters = Math.max(reach * (0.55 + random() * 0.9), away.near);
    strikes.push({
      at,
      away: meters,
      bearing: random() * Math.PI * 2,
      shape: Math.floor(random() * 1000),
      heard: at + Math.min(meters * perMeter, longest),
    });
  }
  return strikes;
}

export function clapOf({ away }: Strike): Clap {
  const { near, mid } = CONFIG.claps;
  return away < near ? 'near' : away < mid ? 'mid' : 'far';
}

/**
 * A thunderstorm over the village, from the first dark cloud to the rainbow. What it is like at any
 * moment follows from its seed and its time alone, so that friends can live through the same one.
 * Simulation only.
 */
export class Storm {
  readonly #events: StormEvents;
  #time = -1;
  #seed = 0;
  #strikes: readonly Strike[] = [];

  constructor(events: StormEvents = {}) {
    this.#events = events;
  }

  get on(): boolean {
    return this.#time >= 0;
  }

  /** Seconds since it began; -1 without one. */
  get time(): number {
    return this.#time;
  }

  get seed(): number {
    return this.#seed;
  }

  begin(seed: number, time = 0): void {
    this.#seed = seed;
    this.#time = time;
    this.#strikes = strikesOf(seed);
  }

  end(): void {
    this.#time = -1;
    this.#strikes = [];
  }

  /** One step. */
  step(dt: number): void {
    if (!this.on) return;
    const before = this.#time;
    this.#time += dt;
    for (const strike of this.#strikes) {
      if (strike.at > before && strike.at <= this.#time) this.#events.onFlash?.(strike);
      if (strike.heard > before && strike.heard <= this.#time)
        this.#events.onThunder?.(strike, clapOf(strike));
    }
    if (this.#time >= CONFIG.over) this.end();
  }

  /** How dark the clouds have made it, from 0 to 1. */
  get gloom(): number {
    const { gather, clears, clear } = CONFIG.clouds;
    return this.on ? ease(between(this.#time, 0, gather, clears, clear)) : 0;
  }

  /** How hard it rains, from 0 to 1. */
  get rain(): number {
    const { from, pours, until, fades } = CONFIG.rain;
    return this.on ? between(this.#time, from, pours, until, fades) : 0;
  }

  get rainbow(): number {
    const { from, lasts, fades } = CONFIG.rainbow;
    return this.on ? between(this.#time, from, fades, from + lasts - fades, fades) : 0;
  }

  /** Whether there are clouds up there, or rain falls: until it is over nobody sets out by boat. */
  get brews(): boolean {
    return this.#time >= 0 && this.#time < CONFIG.people.out;
  }

  /** Whether everybody has seen what is coming, and nobody stays out in the open. */
  get drives(): boolean {
    return this.#time >= CONFIG.people.runs && this.#time < CONFIG.people.out;
  }

  /** The lightning that is to be seen right now; null for none. */
  get strike(): Strike | null {
    return (
      this.#strikes.find(({ at }) => this.#time >= at && this.#time < at + FLASH.lasts) ?? null
    );
  }

  /** How bright it is for it, from 0 to 1: less for whatever strikes far away. */
  get flash(): number {
    const { strike } = this;
    if (!strike) return 0;
    const since = this.#time - strike.at;
    let light = 0;
    for (const { at, bright, fades } of FLASH.pulses)
      if (since >= at) light = Math.max(light, bright * Math.exp(-(since - at) / fades));
    return light * nearness(strike);
  }
}

/** From 1 right overhead to about a third where one only sees the clouds light up. */
export const nearness = ({ away }: Pick<Strike, 'away'>): number =>
  0.32 + 0.68 / (1 + (away / 900) ** 2);
