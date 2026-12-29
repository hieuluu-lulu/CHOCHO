import {
  BOOT_ACTS,
  KID_DOES,
  PITCH_RATE,
  PITCH_TABLE,
  type Boot,
  type PitchFrame,
  type PitchRow,
} from '../../../../shared/pitch';
import { Vector3 } from 'three';
import { FOOTBALL_CONFIG as CONFIG } from '../../../data/football';
import type { Kid } from './Kid';
import type { Pitch } from './Pitch';

/** What the room passes on between the windows of a match. */
export interface PitchWire {
  tellPitch(frame: PitchFrame): void;
  tellBoot(boot: Boot): void;
  nextFrame(): PitchFrame | null;
  nextBoot(): { readonly seat: number; readonly boot: Boot } | null;
}

/** The numbers of each of the children in a frame, in the order of `Pitch.kids`. */
export const KID_FIELDS = [
  { x: 'teoX', z: 'teoZ', facing: 'teoFacing', speed: 'teoSpeed', does: 'teoDoes' },
  { x: 'bomX', z: 'bomZ', facing: 'bomFacing', speed: 'bomSpeed', does: 'bomDoes' },
  { x: 'noX', z: 'noZ', facing: 'noFacing', speed: 'noSpeed', does: 'noDoes' },
] as const satisfies readonly Readonly<
  Record<'x' | 'z' | 'facing' | 'speed' | 'does', keyof PitchRow>
>[];

/** Whoever says that they have the ball is no farther from it than this, by what is known here. */
const WITHIN = 3.2;
const HEAD = 1.4;
/** Nobody shoots harder than this, whatever their window says. */
const HARDEST = 17;
const HIGHEST = 7;
/** So much later than it was done something is still made up for, in seconds. */
const LATEST = 0.3;

function doesOf({ kicking, calls, leaning }: Kid): number {
  const { kicks, calls: calling, left, right } = KID_DOES;
  const leans = leaning === 0 ? 0 : leaning < 0 ? left : right;
  return (kicking > 0 ? kicks : 0) + (calls ? calling : 0) + leans;
}

/**
 * For the window that works out what the ball does: takes in what the others have done with it in
 * theirs, and tells them all how it stands. Of two who want the ball the first one has it.
 */
export class PitchTeller {
  readonly #pitch: Pitch;
  readonly #wire: PitchWire;
  readonly #heard = new Map<number, number>();
  readonly #kick = new Vector3();
  #time = 0;
  #since = Infinity;
  #flight = -1;

  constructor(pitch: Pitch, wire: PitchWire) {
    this.#pitch = pitch;
    this.#wire = wire;
  }

  /** Another match, or another window had it until now. */
  clear(): void {
    this.#heard.clear();
    this.#since = Infinity;
  }

  /** Before a step: what the others have done. */
  listen(): void {
    for (let sent = this.#wire.nextBoot(); sent; sent = this.#wire.nextBoot()) {
      this.#heard.set(sent.seat, sent.boot.number);
      this.#take(sent.seat, sent.boot);
    }
  }

  /** After a step: twenty times a second, and at once when somebody else has the ball. */
  tell(dt: number, now = false): void {
    this.#time += dt;
    this.#since += dt;
    const { flight } = this.#pitch;
    // Half a step of grace, so that it does not fall behind for want of a rounding.
    if (!now && flight === this.#flight && this.#since < 1 / PITCH_RATE - dt / 2) return;
    this.#since = 0;
    this.#flight = flight;
    this.#wire.tellPitch({ row: this.#write(), heard: new Map(this.#heard) });
  }

  #take(seat: number, boot: Boot): void {
    const pitch = this.#pitch;
    const { position } = pitch.ball;
    const person = pitch.people.find(({ who }) => who === seat);
    const act = BOOT_ACTS[boot.act];
    if (!person || act === 'ping') return;
    if (act === 'call') {
      pitch.striker.hear(person);
      return;
    }
    const has = pitch.holder === seat;
    const near = Math.hypot(boot.x - position.x, boot.z - position.z) <= WITHIN;
    if (!has && (pitch.holder !== null || !near || position.y > HEAD)) return;
    if (near) position.set(boot.x, Math.min(boot.y, HEAD), boot.z);
    if (act === 'touch') {
      if (!has) pitch.take(seat);
      return;
    }
    const kick = this.#kick.set(boot.vx, 0, boot.vz).clampLength(0, HARDEST);
    kick.y = Math.min(Math.max(boot.vy, 0), HIGHEST);
    pitch.send(seat, kick);
    person.rest = CONFIG.rest;
    // It has been on its way ever since.
    pitch.overtake(Math.min(boot.lag, LATEST));
  }

  #write(): PitchRow {
    const { ball, holder, last, flight, kids } = this.#pitch;
    const { position, velocity } = ball;
    const row = PITCH_TABLE.create();
    row.time = this.#time;
    [row.x, row.y, row.z] = [position.x, position.y, position.z];
    [row.vx, row.vy, row.vz] = [velocity.x, velocity.y, velocity.z];
    row.holder = holder === null ? 0 : holder + 1;
    row.last = last === null ? 0 : last + 1;
    row.flight = flight;
    KID_FIELDS.forEach((fields, index) => {
      const kid = kids[index];
      if (!kid) return;
      [row[fields.x], row[fields.z], row[fields.facing]] = [kid.x, kid.z, kid.facing];
      [row[fields.speed], row[fields.does]] = [Math.max(kid.speed, 0), doesOf(kid)];
    });
    return row;
  }
}
