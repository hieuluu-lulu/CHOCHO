import { CHANCE_CONFIG as CONFIG, type ChanceId } from '../../data/chances';

/** One of the things that happen by chance. */
export interface Chance {
  readonly id: ChanceId;
  /** Whether it is going on. */
  readonly on: boolean;
  /** Begins near the player, if there is a place for it. Returns whether it has. */
  begin(): boolean;
}

/**
 * What happens in the village without anybody having asked for it: one thing at a time, every few
 * minutes, and never the same one twice in a row. With chance from a seed. Simulation only.
 */
export class Chances {
  readonly #all: readonly Chance[];
  readonly #random: () => number;
  #last: ChanceId | null = null;
  #left: number;
  #on = false;
  /** Somebody wants to see this one, before anything else happens. */
  #wanted: ChanceId | null = null;

  constructor(all: readonly Chance[], random: () => number) {
    [this.#all, this.#random] = [all, random];
    this.#left = CONFIG.first.least + random() * CONFIG.first.spread;
  }

  /** Seconds until something may happen again. */
  get left(): number {
    return this.#left;
  }

  /** What is going on; null for nothing. */
  get current(): ChanceId | null {
    return this.#all.find(({ on }) => on)?.id ?? null;
  }

  /** One step; `free` says whether the player has eyes for anything of the kind. */
  update(dt: number, free: boolean): void {
    const on = this.current !== null;
    if (this.#on && !on) this.#left = CONFIG.next.least + this.#random() * CONFIG.next.spread;
    this.#on = on;
    if (on || !free) return;
    this.#left -= dt;
    if (this.#left > 0) return;
    this.#left = CONFIG.again;
    this.#draw();
  }

  /** Makes one of them happen right away; for whoever wants to see it. */
  force(id: ChanceId): boolean {
    const chance = this.#all.find((each) => each.id === id);
    if (!chance || this.current !== null || !chance.begin()) return false;
    this.#last = id;
    this.#on = true;
    return true;
  }

  /** Has one of them come first, as soon as the player has eyes for it and there is a place. */
  want(id: ChanceId): void {
    this.#wanted = id;
    this.#left = CONFIG.wanted;
  }

  reset(): void {
    this.#on = false;
    const { first, wanted } = CONFIG;
    this.#left = this.#wanted ? wanted : first.least + this.#random() * first.spread;
  }

  /** Any but the last one, and if there is no place for it, the next. */
  #draw(): void {
    if (this.#wanted) {
      if (this.force(this.#wanted)) this.#wanted = null;
      return;
    }
    const others = this.#all.filter(({ id }) => id !== this.#last);
    const from = Math.floor(this.#random() * others.length);
    for (let index = 0; index < others.length; index += 1) {
      const chance = others[(from + index) % others.length];
      if (!chance?.begin()) continue;
      this.#last = chance.id;
      this.#on = true;
      return;
    }
  }

  describe(info: Record<string, number | string | boolean>): void {
    info['chance.on'] = this.current ?? '';
    info['chance.left'] = Math.round(this.#left);
  }
}
