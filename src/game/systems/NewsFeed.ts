import { EXPLORATION_CONFIG } from '../../data/collectibles';
import type { ProgressNews } from '../ProgressView';
import type { ProgressSystem } from './ProgressSystem';

/** Shows the news about the player's progress one after the other, each for a moment. */
export class NewsFeed {
  readonly #progress: Pick<ProgressSystem, 'takeNews'>;
  readonly #duration: number;
  #current: ProgressNews | null = null;
  #timer = 0;

  constructor(
    progress: Pick<ProgressSystem, 'takeNews'>,
    duration: number = EXPLORATION_CONFIG.newsDuration,
  ) {
    this.#progress = progress;
    this.#duration = duration;
  }

  get current(): ProgressNews | null {
    return this.#current;
  }

  /** One step. While `held`, something more important has its place, and the news waits. */
  update(dt: number, held: boolean): void {
    if (held) return;
    this.#timer -= dt;
    if (this.#timer > 0) return;
    this.#current = this.#progress.takeNews();
    this.#timer = this.#current ? this.#duration : 0;
  }

  /** Takes the current news off, e.g. because the progress it tells of has been erased. */
  clear(): void {
    this.#current = null;
    this.#timer = 0;
  }
}
