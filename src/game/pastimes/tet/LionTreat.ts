import { MathUtils } from 'three';
import type { PastimeAction } from '../../../data/pastimes';
import { TET_CONFIG } from '../../../data/tet';
import { restingArms, type Arms } from '../../entities/Figure/dealPoses';
import type { Point3 } from '../../physics/CollisionWorld';
import type { Purse } from '../../systems/Purse';
import { away, type OnPastime, type Pastime, type Performer, type Steering } from '../Pastime';
import { Seat } from '../Seat';
import type { LionTroupe } from './LionTroupe';

const CONFIG = TET_CONFIG.lion;
/** From the first moment to the last bow. */
const WHOLE = CONFIG.snap + 0.3 + CONFIG.bows;
const { smoothstep } = MathUtils;

/** What of the troupe it takes. */
export type Lion = Pick<
  LionTroupe,
  'front' | 'out' | 'dancing' | 'left' | 'treated' | 'treat' | 'dismiss'
>;

export interface TreatSources {
  /** Null while there is none, out of season. */
  readonly lion: () => Lion | null;
  readonly purse: Pick<Purse, 'money' | 'spend'>;
  readonly floorAt: (x: number, z: number) => number;
  readonly emit: OnPastime;
}

/**
 * Lì xì cho lân: while it dances one holds out an envelope; the lion comes up, snaps for it, and
 * bows three times. It wishes luck to a whole house, and all that for a small note.
 */
export class LionTreat implements Pastime {
  readonly id = 'lion';
  readonly target = 'lion';
  readonly count = null;
  readonly total = null;
  readonly gauge = null;
  /** What the player's arms do: up with it, and down once it is gone. */
  readonly arms: Arms = { ...restingArms(), close: true };
  readonly #sources: TreatSources;
  readonly #seat = new Seat();
  #lion: Lion | null = null;
  #time = 0;
  #given = false;
  #telling = 0;
  #line: 'thanks' | 'broke' = 'thanks';

  constructor(sources: TreatSources) {
    this.#sources = sources;
  }

  get active(): boolean {
    return this.#lion !== null;
  }

  get attended(): boolean {
    return this.#telling > 0;
  }

  get carries(): 'standing' | null {
    return this.active ? 'standing' : null;
  }

  /** Since they hold it out, in seconds. */
  get time(): number {
    return this.#time;
  }

  /** Whether the envelope is still in the player's hands. */
  get holding(): boolean {
    return this.active && !this.#given;
  }

  get action(): PastimeAction | null {
    return this.active ? null : 'treatLion';
  }

  get amount(): number {
    return CONFIG.price;
  }

  get line(): string {
    if (!this.active) return this.#line;
    return this.#given ? 'bows' : 'hold';
  }

  distanceFrom(player: Point3, riding: boolean): number {
    const lion = this.#sources.lion();
    if (riding || this.active || !lion?.out || !lion.dancing) return Infinity;
    if (lion.treated !== null || lion.left < WHOLE + CONFIG.rest) return Infinity;
    const distance = away(player, lion.front);
    return distance <= CONFIG.reach ? distance : Infinity;
  }

  interact(player: Performer): void {
    const lion = this.#sources.lion();
    if (this.active || !lion) return;
    if (this.#sources.purse.money < CONFIG.price) {
      this.#tell('broke');
      return;
    }
    const { x, z } = player.position;
    const { front } = lion;
    const yaw = Math.atan2(x - front.x, z - front.z);
    const { floorAt } = this.#sources;
    this.#seat.take(player, { x, z, yaw, floor: floorAt(x, z), height: 0, standing: true });
    this.#lion = lion;
    this.#time = 0;
    this.#given = false;
    this.#telling = 0;
    lion.treat({ x, z });
  }

  update(dt: number, player: Performer, steering: Steering): void {
    this.#telling = Math.max(this.#telling - dt, 0);
    const lion = this.#lion;
    if (!lion) return;
    if (!this.#seat.hold(dt, player, steering) || !lion.out) {
      this.leave();
      return;
    }
    this.#time += dt;
    const { snap, rest, price } = CONFIG;
    const { arms } = this;
    arms.hold = smoothstep(this.#time, 0, 0.35) * (1 - smoothstep(this.#time, snap, snap + 0.4));
    arms.reach = smoothstep(this.#time, 0.25, 0.7) * (1 - smoothstep(this.#time, snap, snap + 0.4));
    if (!this.#given && this.#time >= snap) {
      this.#given = true;
      if (this.#sources.purse.spend(price)) {
        this.#sources.emit('snap', this.id);
        this.#sources.emit('done', this.id);
      }
    }
    if (this.#time < WHOLE + rest) return;
    this.leave();
    this.#tell('thanks');
  }

  /** The lion goes on with its dance; whoever is gone before it snaps keeps their money. */
  leave(): void {
    this.#lion?.dismiss();
    this.#lion = null;
    this.#seat.leave();
    [this.arms.hold, this.arms.reach] = [0, 0];
  }

  reset(): void {
    this.leave();
    this.#telling = 0;
  }

  #tell(line: 'thanks' | 'broke'): void {
    this.#line = line;
    this.#telling = TET_CONFIG.wish.told;
  }
}
