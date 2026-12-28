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
  readonly #answer: () => 'out' | 'in' | null;
  /** Seconds since anybody has struck it. */
  #sounded = Infinity;
  #beats = 0;
  /** Seconds since the last stroke. */
  #since = Infinity;
  #line = 'steady';

  /** `answer`: what the pupils make of the nine strokes, whom it sends out of class, or in. */
  constructor(
    placement: DrumPlacement,
    emit: OnPastime,
    answer: () => 'out' | 'in' | null = () => null,
  ) {
    this.placement = placement;
    this.#emit = emit;
    this.#answer = answer;
  }

  get active(): boolean {
    return this.#since < CONFIG.pause;
  }

  get sinceBeat(): number {
    return this.#sounded;
  }

  /** Whoever looks after it beats it. */
  sound(): void {
    this.#sounded = 0;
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
    this.sound();
    player.face(this.placement.stand.yaw);
    this.#emit('beat', this.id);
    if (this.#beats < CONFIG.beats) return;
    this.#line = this.#answer() ?? 'done';
    this.#emit('done', this.id);
  }

  update(dt: number, player: Performer): void {
    this.#since += dt;
    this.#sounded += dt;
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
