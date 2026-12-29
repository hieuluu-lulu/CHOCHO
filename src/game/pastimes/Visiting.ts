import { VISIT_CONFIG as CONFIG, type HostId } from '../../data/visit';
import type { Spot } from '../navigation/Spot';
import type { Point3 } from '../physics/CollisionWorld';
import { away, type OnPastime, type Pastime, type Performer } from './Pastime';

/** Somebody at home where the player is a guest, who can be spoken to. */
export interface Host {
  readonly id: HostId;
  /** Whose mother or father that is. */
  readonly child: string;
  readonly spot: Spot;
  /** The player greets them: they turn round, and say something. */
  answer(from: Spot): void;
}

/**
 * Qua nhà bạn chơi: whoever is a guest in the house of a friend greets the friend's parents, as
 * children do, and has a word with them. They are nobody's mother and father but the friend's:
 * there is no dinner here for guests, and no bed.
 */
export class Visiting implements Pastime {
  readonly id = 'visit';
  readonly active = false;
  readonly carries = null;
  readonly action = 'greetHost';
  readonly line = 'visit';
  readonly count = null;
  readonly total = null;
  readonly gauge = null;
  readonly #hosts: () => readonly Host[];
  readonly #emit: OnPastime;
  #near: Host | null = null;
  /** Whether they have been greeted, on this visit. */
  #greeted = false;

  /** `hosts` are those in the house that the player is in, and up. */
  constructor(hosts: () => readonly Host[], emit: OnPastime) {
    this.#hosts = hosts;
    this.#emit = emit;
  }

  /** Whoever comes in is told who they are, until they have been greeted. */
  get attended(): boolean {
    return this.#near !== null && !this.#greeted;
  }

  get target(): string {
    return this.#near?.id ?? '';
  }

  get subject(): string | null {
    return this.#near?.child ?? null;
  }

  distanceFrom(player: Point3, riding: boolean): number {
    this.#near = null;
    let nearest = Infinity;
    if (riding) return nearest;
    for (const host of this.#hosts()) {
      const distance = away(player, host.spot);
      if (distance <= CONFIG.reach && distance < nearest) [nearest, this.#near] = [distance, host];
    }
    return nearest;
  }

  interact(player: Performer): void {
    const host = this.#near;
    if (!host) return;
    const { position } = player;
    player.face(Math.atan2(position.x - host.spot.x, position.z - host.spot.z));
    this.#greeted = true;
    this.#emit('greet', this.id);
    host.answer(position);
  }

  update(): void {
    if (this.#hosts().length === 0) [this.#near, this.#greeted] = [null, false];
  }

  leave(): void {
    // Nor is there anything to break off.
  }

  reset(): void {
    [this.#near, this.#greeted] = [null, false];
  }
}
