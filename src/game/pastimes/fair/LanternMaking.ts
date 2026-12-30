import {
  CRAFTED_KINDS,
  FAIR_CONFIG,
  LANTERN_STEPS,
  type CraftedKind,
  type LanternKind,
  type LanternLine,
  type LanternStep,
} from '../../../data/fair';
import type { PastimeAction } from '../../../data/pastimes';
import type { Point3 } from '../../physics/CollisionWorld';
import type { FairNight } from '../../systems/FairNight';
import type { Stand } from '../group/Stand';
import {
  away,
  type OnPastime,
  type Pastime,
  type PastimeEvent,
  type Performer,
  type Steering,
} from '../Pastime';
import { Seat, type SeatPlace } from '../Seat';
import type { FairPlace } from './FairPlace';

const { reach, takes, told, admires, struck, catches } = FAIR_CONFIG.craft;

/** A lantern that somebody makes on the mat, the player or a friend, as far as it is to be seen. */
export interface CraftWork {
  /** Where they sit, and which way they look; null while they do not. */
  readonly place: Pick<SeatPlace, 'x' | 'z' | 'yaw' | 'floor'> | null;
  readonly kind: CraftedKind;
  /** How many steps are done or begun, how far the last of them is, and the work altogether. */
  readonly laid: number;
  readonly progress: number;
  readonly work: number;
}

/** What is heard of each step as it begins. */
const SOUNDS: Readonly<Record<LanternStep, PastimeEvent>> = {
  frame: 'take',
  paper: 'fold',
  paint: 'fold',
  handle: 'take',
  candle: 'light',
};

/** One that the player made before, and where they put it down to make another one. */
export interface SpareLantern extends Stand {
  readonly kind: CraftedKind;
  readonly floor: number;
}
/** It stands beside them, and a second one behind that: seen from their seat. */
const PUT_DOWN = [
  { right: -0.52, back: 0.06 },
  { right: -0.5, back: 0.34 },
] as const;
const PUT_DOWN_TURN = 0.6;

export interface LanternSources {
  readonly place: Pick<FairPlace, 'mat'>;
  readonly floorAt: (x: number, z: number) => number;
  /** Whether a friend sits there already. */
  readonly taken: (seat: Stand) => boolean;
  readonly night: Pick<FairNight, 'open' | 'out'>;
  /** Whether one of those who make lanterns there is at the mat, to show some and to light them. */
  readonly helped: () => boolean;
  readonly emit: OnPastime;
}

/**
 * Làm lồng đèn: on the mat at the fair one makes a lantern, step by step, and then walks through
 * the village with it, along with the procession. It is carried until the morning. The fire is for
 * the grown-ups: one of them leans over and lights the candle.
 */
export class LanternMaking implements Pastime, CraftWork {
  readonly id = 'lantern';
  readonly target = 'lantern';
  readonly total = LANTERN_STEPS.length;
  readonly gauge = null;
  readonly #sources: LanternSources;
  readonly #seat = new Seat();
  #place: SeatPlace | null = null;
  /** The kind that is looked at, or made; its place among those that can be. */
  #choice = 0;
  /** How many steps are done, the last of them since when, and whether its candle is lit yet. */
  #laid = 0;
  #since = Infinity;
  #struck = false;
  #lit = false;
  #telling = 0;
  #held: CraftedKind | null = null;
  #spares: readonly SpareLantern[] = [];

  constructor(sources: LanternSources) {
    this.#sources = sources;
  }

  /** The one that the player has made, and carries tonight; null for none. */
  get held(): LanternKind | null {
    return this.#sources.night.out ? this.#held : null;
  }

  /** The one in their hand whose candle has been lit while they sit there; null for none. */
  get lit(): LanternKind | null {
    return this.active && this.#lit ? this.#held : null;
  }

  /** Those that stand on the mat, for as long as somebody looks after them. */
  get spares(): readonly SpareLantern[] {
    return this.#spares;
  }

  get active(): boolean {
    return this.#place !== null;
  }

  get attended(): boolean {
    return this.#telling > 0;
  }

  get carries(): 'crafting' | null {
    return this.active ? 'crafting' : null;
  }

  /** Where the player sits; null while they do not. */
  get place(): SeatPlace | null {
    return this.#place;
  }

  get kind(): CraftedKind {
    return CRAFTED_KINDS[this.#choice] ?? CRAFTED_KINDS[0];
  }

  /** What is on it so far, and the last of it how far, 0 to 1. */
  get laid(): number {
    return this.#laid;
  }

  get progress(): number {
    const step = LANTERN_STEPS[this.#laid - 1];
    return step ? Math.min(this.#since / takes[step], 1) : 1;
  }

  /** How far the work is altogether, in steps: 2.5 is in the middle of the third. */
  get work(): number {
    return this.#laid === 0 ? 0 : this.#laid - 1 + this.progress;
  }

  get action(): PastimeAction | null {
    if (!this.active) return 'sitToCraft';
    const busy = this.progress < 1 || !this.#seat.settled || this.#laid === this.total;
    return busy ? null : 'makeLantern';
  }

  /** Another kind, as long as none is begun. */
  get other(): PastimeAction | null {
    return this.active && this.#laid === 0 && this.#seat.settled ? 'nextLantern' : null;
  }

  /** The id of its kind: the UI has a name for it. */
  get subject(): CraftedKind {
    return this.kind;
  }

  get line(): LanternLine {
    if (!this.active || this.#laid === this.total) {
      const lit = !this.active || this.work >= this.total - 1 + catches;
      return lit ? 'made' : 'candle';
    }
    if (this.#laid === 0) return 'choosing';
    // What is being done, and after that what comes next.
    return LANTERN_STEPS[this.progress < 1 ? this.#laid - 1 : this.#laid] ?? 'candle';
  }

  get count(): number | null {
    if (!this.active) return this.total;
    return this.progress < 1 ? this.#laid - 1 : this.#laid;
  }

  distanceFrom(player: Point3, riding: boolean): number {
    const { night, helped } = this.#sources;
    if (riding || this.active || !night.open || !helped()) return Infinity;
    const [, distance] = this.#nearest(player);
    return distance <= reach ? distance : Infinity;
  }

  interact(player: Performer): void {
    if (!this.active) {
      const [seat] = this.#nearest(player.position);
      if (!seat) return;
      const { x, z, yaw } = seat;
      const { place, floorAt } = this.#sources;
      this.#place = { x, z, yaw, floor: floorAt(x, z) + place.mat.thick, height: 0 };
      this.#begin();
      this.#telling = 0;
      this.#putDown(this.#place);
      this.#seat.take(player, this.#place);
      return;
    }
    if (this.action === null) return;
    const step = LANTERN_STEPS[this.#laid];
    if (!step) return;
    this.#laid += 1;
    this.#since = 0;
    if (step !== 'candle') this.#sources.emit(SOUNDS[step], this.id);
  }

  interactOther(): void {
    if (this.other === null) return;
    this.#choice = (this.#choice + 1) % CRAFTED_KINDS.length;
    this.#sources.emit('fold', this.id);
  }

  update(dt: number, player: Performer, steering: Steering): void {
    this.#telling = Math.max(this.#telling - dt, 0);
    const { night, helped } = this.#sources;
    if (!night.out) this.#held = null;
    if (this.#spares.length > 0 && !helped()) this.#spares = [];
    if (!this.active) return;
    this.#since += dt;
    const lights = this.#laid === this.total;
    if (lights) this.#shine(this.work - this.total + 1);
    // Nobody gets up while a match is held to what they have in their hands.
    const still = lights && this.progress < 1;
    const stays = this.#seat.hold(dt, player, still ? SEATED : steering);
    if (!stays || !night.open) {
      this.leave();
      return;
    }
    if (lights && this.#since >= takes.candle + admires) {
      this.#seat.getUp(player);
      this.leave();
    }
  }

  /** What was begun is finished by those who sit there; the one that shines is taken along. */
  leave(): void {
    const last = this.#spares.at(-1);
    // Nothing has come of the new one: they take the old one up again.
    if (last && this.active && !this.#lit) this.#spares = this.#spares.slice(0, -1);
    this.#place = null;
    this.#seat.leave();
    this.#begin();
  }

  /** The player is put elsewhere. What they carry they still have. */
  reset(): void {
    this.leave();
    this.#telling = 0;
  }

  #begin(): void {
    [this.#laid, this.#since] = [0, Infinity];
    [this.#struck, this.#lit] = [false, false];
  }

  /** Whoever has one already needs both hands: it stands beside them meanwhile. */
  #putDown({ x, z, yaw, floor = 0 }: SeatPlace): void {
    if (this.#held === null) return;
    const others = this.#spares.slice(1 - PUT_DOWN.length);
    const { right, back } = PUT_DOWN[others.length] ?? PUT_DOWN[0];
    const [sin, cos] = [Math.sin(yaw), Math.cos(yaw)];
    const spot = { x: x + right * cos + back * sin, z: z + back * cos - right * sin };
    this.#spares = [...others, { ...spot, yaw: yaw + PUT_DOWN_TURN, floor, kind: this.#held }];
  }

  /** One of the makers has a match: it is struck, and held to the wick until that burns. */
  #shine(done: number): void {
    const { emit } = this.#sources;
    if (!this.#struck && done >= struck) {
      this.#struck = true;
      emit(SOUNDS.candle, this.id);
    }
    if (done < catches || this.#lit) return;
    this.#lit = true;
    this.#held = this.kind;
    this.#telling = told;
    emit('give', this.id);
  }

  #nearest(player: { readonly x: number; readonly z: number }): [Stand | null, number] {
    let [found, closest]: [Stand | null, number] = [null, Infinity];
    const { place, taken } = this.#sources;
    for (const seat of place.mat.seats) {
      const distance = away(player, seat);
      if (distance < closest && !taken(seat)) [found, closest] = [seat, distance];
    }
    return [found, closest];
  }
}

const SEATED: Steering = { moveX: 0, moveY: 0, cameraYaw: 0 };
