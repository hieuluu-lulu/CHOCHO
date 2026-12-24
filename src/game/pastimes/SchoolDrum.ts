import { DRUM_CONFIG as CONFIG, type PastimeAction } from '../../data/pastimes';
import type { Point3 } from '../physics/CollisionWorld';
import { away, type OnPastime, type Pastime, type Performer } from './Pastime';

export interface DrumPlacement {
  /** The middle of its skin. */
  readonly skin: Point3;
  /** Where one stands to beat it. */
  readonly stand: { readonly x: number; readonly z: number; readonly yaw: number };
}

/** Đánh trống trường: nine strokes, neither hasty nor slow, and school begins. */
export class SchoolDrum implements Pastime {
  readonly id = 'drum';
  readonly carries = null;
  readonly action: PastimeAction = 'beat';
  readonly target = 'drum';
  readonly total = CONFIG.beats;
  readonly gauge = null;
  readonly placement: DrumPlacement;
  readonly #emit: OnPastime;
  #beats = 0;
  /** Seconds since the last stroke. */
  #since = Infinity;
  #line = 'steady';

  constructor(placement: DrumPlacement, emit: OnPastime) {
    this.placement = placement;
    this.#emit = emit;
  }

  get active(): boolean {
    return this.#since < CONFIG.pause;
  }

  get sinceBeat(): number {
    return this.#since;
  }

  get count(): number | null {
    return this.#beats;
  }

  get line(): string {
    return this.#line;
  }

  distanceFrom(player: Point3, riding: boolean): number {
    const distance = away(player, this.placement.stand);
    return !riding && distance <= CONFIG.reach ? distance : Infinity;
  }

  interact(player: Performer): void {
    if (this.#since < CONFIG.rest) return;
    const [quick, slow] = CONFIG.steady;
    const hasty = this.#since < quick;
    const goesOn = !hasty && this.#since <= slow && this.#beats < CONFIG.beats;
    this.#beats = goesOn ? this.#beats + 1 : 1;
    this.#line = hasty ? 'hasty' : 'steady';
    this.#since = 0;
    player.face(this.placement.stand.yaw);
    this.#emit('beat', this.id);
    if (this.#beats < CONFIG.beats) return;
    this.#line = 'done';
    this.#emit('done', this.id);
  }

  update(dt: number, player: Performer): void {
    this.#since += dt;
    if (away(player.position, this.placement.stand) > CONFIG.reach + 0.6) this.leave();
  }

  leave(): void {
    this.#since = Infinity;
    this.#beats = 0;
  }

  reset(): void {
    this.leave();
  }
}
