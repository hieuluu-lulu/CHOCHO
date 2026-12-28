import type { Spot } from '../navigation/Spot';
import type { Kid } from '../pastimes/football/Kid';
import type { Homegoer } from '../pastimes/group/Homegoers';
import type { Walker } from '../pastimes/group/Walker';

interface GoerPlan {
  /** Where they are again in the morning. */
  readonly place: () => Spot;
  readonly comeBack: () => void;
  readonly comeOnFoot: (sees: (spot: Spot) => boolean) => boolean;
}

/** Somebody of the school, who walks home in the afternoon and comes back in the morning. */
export class SchoolGoer<Mood extends string> implements Homegoer {
  readonly #walker: Walker<Mood>;
  readonly #plan: GoerPlan;

  constructor(walker: Walker<Mood>, plan: GoerPlan) {
    this.#walker = walker;
    this.#plan = plan;
  }

  get body(): Kid {
    return this.#walker.body;
  }

  get home(): Spot {
    return this.#plan.place();
  }

  get arrived(): boolean {
    return this.#walker.mood === 'idle';
  }

  getReady(): boolean {
    return this.#walker.mood !== 'running';
  }

  setOut(way: readonly Spot[], pace: number): void {
    const { body } = this.#walker;
    this.#walker.go(way, { ...(way.at(-1) ?? body), yaw: body.facing }, 'idle', pace);
  }

  comeBack(): void {
    this.#plan.comeBack();
  }

  comeOnFoot(sees: (spot: Spot) => boolean): boolean {
    return this.#plan.comeOnFoot(sees);
  }
}
