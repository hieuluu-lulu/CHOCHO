import { MathUtils, Vector3 } from 'three';
import { HAUL_CONFIG as CONFIG, TUMBLE_TIMES } from '../../data/ditch';
import { STUCK_KID, type PastimeAction } from '../../data/pastimes';
import type { Ditches, Haul } from '../ditch/Ditches';
import type { Spot } from '../navigation/Spot';
import type { Point3 } from '../physics/CollisionWorld';
import { away, type OnPastime, type Pastime, type Performer } from './Pastime';

/** Somebody who sits in a ditch, and would not mind a hand. */
export interface Stuck extends Spot {
  /** The name of a friend; null for a child of the village. */
  readonly name: string | null;
  /** The place of a friend in the room: it is told to their window, which has them get out. */
  readonly seat: number | null;
  /** Whether they still sit there, and have wiped the water out of their eyes. */
  readonly sunk: boolean;
  /** Somebody has hold of both their hands. */
  haul(haul: Haul): void;
}

/** What the hands of whoever pulls do: how far down they reach, and how hard they pull, 0 to 1. */
export interface Hauling {
  reach: number;
  pull: number;
}

export interface RescueSources {
  readonly ditches: Ditches;
  /** Whoever sits in a ditch at the moment. */
  readonly stuck: () => readonly Stuck[];
  readonly random: () => number;
  /** They have been pulled in themselves. */
  readonly onSlip: () => void;
  readonly emit: OnPastime;
}

const { smoothstep, lerp } = MathUtils;
const STILL = new Vector3();
/** They step up to the edge in this time. */
const STEPS_UP = 0.22;
/** So far on in the pull they are when they feel the whole weight. */
const STRAINS_AT = 0.2;

type Phase = 'grasp' | 'pull' | 'laugh';

/**
 * Kéo lên: pulling somebody out of a ditch. Up to the edge, down with both hands, and back with
 * all one's weight, until they are both on the bank and laugh; or both of them are in the water,
 * which is even funnier. Simulation only.
 */
export class Rescue implements Pastime {
  readonly id = 'rescue';
  readonly line = 'pull';
  readonly count = null;
  readonly total = null;
  readonly gauge = null;
  readonly #sources: RescueSources;
  readonly #hands: Hauling = { reach: 0, pull: 0 };
  readonly #from = new Vector3();
  readonly #at = new Vector3();
  #near: Stuck | null = null;
  #who: Stuck | null = null;
  #haul: Haul | null = null;
  #phase: Phase = 'grasp';
  #time = 0;
  #slips = false;
  /** For how long they have pulled at somebody who has not come up yet. */
  #strained = 0;

  constructor(sources: RescueSources) {
    this.#sources = sources;
  }

  get active(): boolean {
    return this.#haul !== null;
  }

  get carries(): 'standing' | null {
    return this.active ? 'standing' : null;
  }

  get action(): PastimeAction | null {
    return this.active ? null : 'pullOut';
  }

  /** A friend by their name. */
  get target(): string {
    return (this.#who ?? this.#near)?.name ?? STUCK_KID;
  }

  get subject(): string | null {
    return (this.#who ?? this.#near)?.name ?? null;
  }

  /** For whoever poses them; null while they pull nobody. */
  get hands(): Readonly<Hauling> | null {
    return this.active ? this.#hands : null;
  }

  /** Whom of the friends they pull: their place in the room; null for nobody. */
  get pulls(): number | null {
    return this.active && this.#phase === 'pull' ? (this.#who?.seat ?? null) : null;
  }

  distanceFrom(player: Point3, riding: boolean): number {
    this.#near = null;
    if (riding) return Infinity;
    let nearest = Infinity;
    for (const one of this.#sources.stuck()) {
      const far = one.sunk ? away(player, one) : Infinity;
      if (far > CONFIG.reach || far >= nearest) continue;
      [nearest, this.#near] = [far, one];
    }
    // Whoever stands down there themselves climbs out first.
    return this.#near && this.#sources.ditches.holds(player) ? Infinity : nearest;
  }

  interact(player: Performer): void {
    const who = this.#near;
    if (this.active || !who) return;
    const { ditches, random } = this.#sources;
    const haul = ditches.haul(who, player.position);
    if (!haul) return;
    [this.#who, this.#haul] = [who, haul];
    this.#from.copy(player.position);
    this.#slips = random() < CONFIG.slips;
    this.#enter('grasp');
  }

  update(dt: number, player: Performer): void {
    const [who, haul] = [this.#who, this.#haul];
    if (!who || !haul) return;
    this.#time += dt;
    if (this.#phase === 'pull' && who.seat !== null && who.sunk && !this.#strain(dt)) return;
    const { stand, back, inX, inZ } = haul;
    const hands = this.#hands;
    if (this.#phase === 'grasp') {
      const share = smoothstep(this.#time, 0, STEPS_UP);
      place(this.#at, this.#from, stand, share);
      hands.reach = smoothstep(this.#time, STEPS_UP * 0.4, CONFIG.grasps);
      hands.pull = 0;
      if (this.#time >= CONFIG.grasps) this.#take(who, haul);
    } else {
      const share = this.#phase === 'laugh' ? 1 : this.#time / TUMBLE_TIMES.hauled;
      place(this.#at, stand, back, smoothstep(share, 0.34, 0.8));
      hands.pull = smoothstep(share, 0.12, 0.5);
      hands.reach = 1 - smoothstep(share, 0.8, 1);
      if (this.#phase === 'pull' && share >= 1) {
        this.#enter('laugh');
        this.#sources.emit('done', this.id);
      } else if (this.#phase === 'laugh' && this.#time >= CONFIG.laughs) this.leave();
    }
    // On the way in they turn to the water, and stay turned to whoever comes out of it.
    player.carry(this.#at, STILL, Math.atan2(-inX, -inZ));
  }

  leave(): void {
    this.#who = this.#haul = null;
    this.#hands.reach = this.#hands.pull = 0;
  }

  reset(): void {
    this.leave();
    this.#near = null;
  }

  /** Whether both of them laugh about it. */
  get laughs(): boolean {
    return this.active && this.#phase === 'laugh';
  }

  /** Hand in hand now: up with them, or down with both. */
  #take(who: Stuck, haul: Haul): void {
    if (this.#slips) {
      this.leave();
      this.#sources.onSlip();
      return;
    }
    // They have climbed out by themselves in the meantime.
    if (!who.sunk && who.seat === null) {
      this.leave();
      return;
    }
    who.haul(haul);
    this.#enter('pull');
    this.#sources.emit('heave', this.id);
  }

  /**
   * A friend comes up in their own window first: until this one hears of it nothing gives. Returns
   * whether they still hold on.
   */
  #strain(dt: number): boolean {
    this.#strained += dt;
    this.#time = Math.min(this.#time, TUMBLE_TIMES.hauled * STRAINS_AT);
    if (this.#strained > CONFIG.strains) this.leave();
    return this.active;
  }

  #enter(phase: Phase): void {
    this.#phase = phase;
    this.#time = this.#strained = 0;
  }
}

function place(out: Vector3, from: Point3, to: Point3, share: number): void {
  out.set(lerp(from.x, to.x, share), lerp(from.y, to.y, share), lerp(from.z, to.z, share));
}
