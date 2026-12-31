import { STOCK_CONFIG as CONFIG } from '../../../data/livestock';
import type { PastimeAction } from '../../../data/pastimes';
import type { BarnHour, Barnyard } from '../../entities/Livestock/Barnyard';
import type { Point3 } from '../../physics/CollisionWorld';
import { away, type OnPastime, type Pastime, type Performer } from '../Pastime';
import { lies, type Yard } from './yardDeeds';

export interface FlockingSources {
  readonly yardAt: (at: Point3) => Yard | null;
  readonly hour: () => BarnHour;
  readonly emit: OnPastime;
}

/**
 * Lùa gà vịt về chuồng: with the long pole behind them the hens go up into their coop, and the ducks
 * into their hut. They would by themselves, but later; the pole stands at the wall for whoever likes.
 */
export class Flocking implements Pastime {
  readonly id = 'flock';
  readonly target: string = 'flock';
  readonly gauge = null;
  readonly carries = null;
  readonly #sources: FlockingSources;
  readonly #me = { x: 0, z: 0 };
  /** The yard whose flock it is; null while the pole stands at the wall. */
  #barn: Barnyard | null = null;
  /** Whether they stand by the wall with it, or by the pole at the wall. */
  #atWall = false;
  #done = false;
  #told = 0;

  constructor(sources: FlockingSources) {
    this.#sources = sources;
  }

  /** Whether the player has the pole. */
  get active(): boolean {
    return this.#barn !== null;
  }

  get attended(): boolean {
    return !this.active && this.#told > 0;
  }

  get action(): PastimeAction | null {
    if (!this.#atWall) return null;
    return this.active ? 'putPole' : 'takePole';
  }

  get line(): string {
    return this.#done ? 'home' : 'drive';
  }

  /** How many are in, of how many. */
  get count(): number | null {
    return this.#barn && this.total !== null ? this.total - this.#barn.strays : null;
  }

  get total(): number | null {
    return this.#barn && fowlsOf(this.#barn);
  }

  distanceFrom(player: Point3, riding: boolean): number {
    if (this.active) return 0;
    const yard = riding ? null : this.#sources.yardAt(player);
    if (!yard || !this.#isOf(yard, player) || yard.barn.strays === 0) return Infinity;
    this.#atWall = true;
    return away(player, yard.barn.place.pole);
  }

  interact(player: Performer): void {
    const { yardAt, emit } = this.#sources;
    if (this.active) {
      if (!this.#atWall) return;
      this.leave();
    } else {
      const yard = yardAt(player.position);
      if (!yard || !this.#isOf(yard, player.position)) return;
      this.#barn = yard.barn;
      this.#done = false;
      this.#drive(player);
    }
    emit('take', this.id);
  }

  update(dt: number, player: Performer): void {
    this.#told = Math.max(this.#told - dt, 0);
    const barn = this.#barn;
    if (!barn) {
      this.#atWall = false;
      return;
    }
    const { position } = player;
    // Back at its place by the wall, before anybody walks to the market with it.
    if (!lies(position, barn.place.bounds, CONFIG.strays)) {
      this.leave();
      return;
    }
    this.#drive(player);
    this.#atWall = away(position, barn.place.pole) <= CONFIG.reach;
    const done = barn.strays === 0;
    if (done && !this.#done) this.#sources.emit('done', this.id);
    this.#done = done;
  }

  leave(): void {
    if (!this.#barn) return;
    this.#barn.drive(null);
    this.#barn = null;
    this.#atWall = false;
    this.#told = this.#done ? CONFIG.told : 0;
  }

  reset(): void {
    this.leave();
    this.#told = 0;
  }

  /** Whether somebody stands by the pole of their own yard, while anybody is awake to be driven. */
  #isOf({ barn, host }: Yard, player: Point3): boolean {
    if (host || this.#sources.hour().asleep) return false;
    return away(player, barn.place.pole) <= CONFIG.reach;
  }

  #drive({ position: { x, z } }: Performer): void {
    [this.#me.x, this.#me.z] = [x, z];
    this.#barn?.drive(this.#me);
  }
}

function fowlsOf({ animals }: Barnyard): number {
  let count = 0;
  for (const { id } of animals) if (id !== 'pig') count += 1;
  return count;
}
