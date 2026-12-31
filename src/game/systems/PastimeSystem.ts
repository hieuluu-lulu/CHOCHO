import type { PastimeAction } from '../../data/pastimes';
import type { PastimeView } from '../GameplayHud';
import type { Pastime, Performer, Steering } from '../pastimes/Pastime';
import type { Point3 } from '../physics/CollisionWorld';

/** How finely a gauge is told: a new view for every step of it is enough. */
const GAUGE_STEPS = 20;

/**
 * Everything there is to do in the village besides teasing dogs, one at a time: it knows what can
 * be begun where the player stands, and lets whatever has been begun go on. Simulation only.
 */
export class PastimeSystem {
  readonly #all: readonly Pastime[];
  #current: Pastime | null = null;
  /** What could be begun here, as of the last look. */
  #near: Pastime | null = null;
  #view: PastimeView | null = null;

  constructor(pastimes: readonly Pastime[]) {
    this.#all = pastimes;
  }

  /** Whether the player is in the middle of something. */
  get active(): boolean {
    return this.#current !== null;
  }

  /** Whether the player goes along with something instead of walking, and how they sit on it. */
  get carries(): Pastime['carries'] {
    return this.#current?.carries ?? null;
  }

  /** What "interact" does for the pastime that goes on, or else for the one that is near. */
  get action(): PastimeAction | null {
    return (this.#current ?? this.#near)?.action ?? null;
  }

  /** What the button that throws sandals does instead: in the middle of something, or near it. */
  get other(): PastimeAction | null {
    return this.#current ? (this.#current.other ?? null) : (this.#near?.offers ?? null);
  }

  get target(): string | null {
    return (this.#current ?? this.#near)?.target ?? null;
  }

  /** What the action costs, or brings in; null where no money changes hands. */
  get amount(): number | null {
    return (this.#current ?? this.#near)?.amount ?? null;
  }

  /** What is told of it; the same object until something of it changes. */
  get view(): PastimeView | null {
    const pastime = this.#current ?? this.#all.find(({ attended }) => attended === true);
    if (!pastime) {
      this.#view = null;
      return null;
    }
    const { id, line, count, total, gauge } = pastime;
    const subject = pastime.subject ?? undefined;
    const other = this.#current || pastime === this.#near ? this.other : null;
    const full = gauge === null ? null : Math.round(gauge * GAUGE_STEPS) / GAUGE_STEPS;
    const before = this.#view;
    const same =
      before?.id === id &&
      before.line === line &&
      before.subject === subject &&
      before.count === count &&
      before.total === total &&
      before.gauge === full &&
      before.other === other;
    if (!same) {
      const view = { id, line, count, total, gauge: full, other };
      this.#view = subject === undefined ? view : { ...view, subject };
    }
    return this.#view;
  }

  /**
   * Looks for something to do where the player is. Returns how far it is from them; Infinity if
   * there is nothing.
   */
  look(player: Point3, riding: boolean): number {
    let nearest = Infinity;
    this.#near = null;
    for (const pastime of this.#all) {
      const distance = pastime.distanceFrom(player, riding);
      if (distance >= nearest) continue;
      nearest = distance;
      this.#near = pastime;
    }
    return nearest;
  }

  /** Begins what is near, or goes on with what has been begun. */
  interact(player: Performer): void {
    const pastime = this.#current ?? this.#near;
    if (!pastime) return;
    pastime.interact(player);
    this.#current = pastime.active ? pastime : null;
  }

  /** The player has been taken along by one of them: it goes on, unless something else does. */
  join(pastime: Pastime): void {
    if (pastime.active) this.#current ??= pastime;
  }

  /** Does the other thing that can be done in the middle of it, or near it, if there is one. */
  interactOther(player: Performer): void {
    const pastime = this.#current ?? (this.#near?.offers ? this.#near : null);
    pastime?.interactOther?.(player);
    if (!this.#current && pastime?.active) this.#current = pastime;
  }

  /** One step. Whoever is carried is moved by it. */
  update(dt: number, player: Performer, steering: Steering): void {
    for (const pastime of this.#all) pastime.update(dt, player, steering);
    if (this.#current && !this.#current.active) this.#current = null;
  }

  /** Whatever goes on is broken off, if it can be. */
  leave(): void {
    this.#current?.leave();
    if (this.#current && !this.#current.active) this.#current = null;
  }

  /** A dog is after the player, or has them already: nobody goes on fishing. */
  flee(): void {
    if (this.#current?.braves !== true) this.leave();
  }

  /** The player is put elsewhere: everything is back where it belongs. */
  reset(): void {
    for (const pastime of this.#all) pastime.reset();
    this.#current = null;
    this.#near = null;
  }

  describe(info: Record<string, number | string | boolean>): void {
    const { view } = this;
    info.pastime = view?.id ?? '';
    info['pastime.line'] = view?.line ?? '';
    info['pastime.count'] = view?.count ?? 0;
    info['pastime.gauge'] = view?.gauge ?? 0;
  }
}
