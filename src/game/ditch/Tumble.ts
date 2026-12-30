import { MathUtils, Vector3 } from 'three';
import { TUMBLE_TIMES, type TumblePhase, type TumbleStyle } from '../../data/ditch';
import { wrapAngle } from '../entities/Fauna/AnimalBody';
import type { Point3 } from '../physics/CollisionWorld';
import type { DitchFall, Haul } from './Ditches';

/** What a fall looks like from one moment to the next, for whoever poses it. */
export interface Tumbling {
  readonly phase: TumblePhase;
  readonly style: TumbleStyle;
  /** How far on the phase is, from 0 to 1, and for how many seconds it has lasted. */
  readonly share: number;
  readonly time: number;
  /** Whether somebody is there to help: then they hold a hand out to them. */
  readonly awaits: boolean;
  /** Which way the head turns first, and such: 1 or -1. */
  readonly side: number;
}

/** What has just begun; the same moments are heard, seen by others, and told to friends. */
export type TumbleEvent = 'slip' | 'splash' | 'spit' | 'climb' | 'out' | 'shake' | 'done';

const { smoothstep, lerp } = MathUtils;
/** So high a body flies over the handlebar, and hops off the edge. */
const ARC = { fling: 1, drop: 0.1 } as const;
/** Seconds after they have come up, and after they have got out. */
const SPIT_AT = 0.3;
const SHAKE_AT = 0.3;
/**
 * While they shake their head they turn round to where they came from: that is where everybody
 * stands who has seen it, and the player with them. Not quite straight at them, in seconds.
 */
const ROUND = { from: 0.6, to: 1.08, askew: 0.4 } as const;
/** How somebody faces who sits in the water: across it, askew after a dive, or back to the bank. */
const TURNED: Readonly<Record<TumbleStyle, number>> = {
  behind: 0,
  belly: 0.9,
  spin: Math.PI,
  somersault: 0,
  dive: 0.75,
};

/**
 * One fall into a ditch, from the slip of a foot until whoever fell has shaken the water off.
 * It moves them along a way that was found free before they fell, so that they always get out;
 * who they are, how it looks and what is heard of it is up to others. Simulation only.
 */
export class Tumble implements Tumbling {
  readonly position = new Vector3();
  readonly #from = new Vector3();
  readonly #fall: DitchFall;
  readonly style: TumbleStyle;
  readonly side: number;
  readonly #onEvent: (event: TumbleEvent) => void;
  #phase: TumblePhase;
  #time = 0;
  /** How they face: at the beginning, when the phase began, and now. */
  #fromYaw: number;
  #facing: number;
  /** Straight at the water from where they fell, and away from it where they get out. */
  readonly #inward: number;
  readonly #outward: number;
  /** Where somebody pulls them out to, if anybody does. */
  readonly #out = new Vector3();
  #outYaw: number;
  /** And from where their hands meet. */
  readonly #grip = new Vector3();
  #patience = 0;
  #awaits = false;
  #over = false;

  constructor(
    fall: DitchFall,
    start: Point3,
    facing: number,
    how: {
      readonly style: TumbleStyle;
      readonly begins: 'teeter' | 'fling' | 'under';
      readonly side: number;
    },
    onEvent: (event: TumbleEvent) => void,
  ) {
    this.#fall = fall;
    this.style = how.style;
    this.side = how.side;
    this.#phase = how.begins;
    this.#onEvent = onEvent;
    this.position.set(start.x, start.y, start.z);
    this.#from.copy(this.position);
    this.#inward = Math.atan2(-fall.inX, -fall.inZ);
    this.#outward = Math.atan2(fall.outX, fall.outZ);
    this.#outYaw = this.#outward;
    this.#out.set(fall.out.x, fall.out.y, fall.out.z);
    this.#fromYaw = this.#facing = facing;
    onEvent(how.begins === 'under' ? 'splash' : 'slip');
  }

  get phase(): TumblePhase {
    return this.#phase;
  }

  get time(): number {
    return this.#time;
  }

  get share(): number {
    return Math.min(this.#time / TUMBLE_TIMES[this.#phase], 1);
  }

  get facing(): number {
    return this.#facing;
  }

  get awaits(): boolean {
    return this.#awaits && this.#phase === 'sit';
  }

  /** They have shaken themselves dry, more or less, and are on their own feet again. */
  get over(): boolean {
    return this.#over;
  }

  /** Whether they sit in the water, where a hand can reach them. */
  get sunk(): boolean {
    return this.#phase === 'under' || this.#phase === 'sit';
  }

  /** Whether they are off dry land: in the air over the water, or in it. */
  get wet(): boolean {
    return this.sunk || this.#phase === 'climb' || this.#phase === 'hauled';
  }

  /** On their feet again, and dripping: whoever wants to move on may. */
  get dripping(): boolean {
    return this.#phase === 'drip';
  }

  get seat(): Point3 {
    return this.#fall.seat;
  }

  /** Where they get out, and the side of the ditch that this is on: pointing towards the water. */
  get exit(): Point3 {
    return this.#out;
  }

  get inX(): number {
    return this.#fall.outX;
  }

  get inZ(): number {
    return this.#fall.outZ;
  }

  /** Somebody may help: for so many seconds they stay where they are, and hold a hand out. */
  wait(seconds: number): void {
    this.#awaits = seconds > 0;
    this.#patience = seconds;
  }

  /** They get out by themselves now, instead of waiting any longer. */
  rise(): void {
    if (this.#phase === 'sit' && this.share >= 1) this.#begin('climb');
  }

  /** Whether they have seen where they are, and could take a hand. */
  get ready(): boolean {
    return this.#phase === 'sit' && this.#time >= ROUND.to;
  }

  /** Somebody has hold of their hands, and pulls them out to where they stand themselves. */
  haul({ out, grip, inX, inZ }: Haul): boolean {
    if (this.#phase !== 'sit') return false;
    this.#out.set(out.x, out.y, out.z);
    this.#grip.set(grip.x, grip.y, grip.z);
    this.#outYaw = Math.atan2(inX, inZ);
    this.#begin('hauled');
    return true;
  }

  /** Moves on before the last drop has fallen. */
  leave(): void {
    if (this.dripping) this.#finish();
  }

  step(dt: number): void {
    if (this.#over) return;
    const before = this.#time;
    this.#time += dt;
    const share = this.share;
    const passes = (at: number): boolean => before < at && this.#time >= at;
    switch (this.#phase) {
      case 'teeter':
        this.#teeter(share);
        if (share >= 1) this.#begin('drop');
        break;
      case 'drop':
      case 'fling':
        this.#fly(share, this.#phase);
        if (share >= 1) this.#begin('under');
        break;
      case 'under':
        this.#settle(share);
        if (share >= 1) this.#begin('sit');
        break;
      case 'sit':
        this.#lookRound();
        if (passes(SPIT_AT)) this.#onEvent('spit');
        this.#patience -= dt;
        if (share >= 1 && (!this.#awaits || this.#patience <= 0)) this.#begin('climb');
        break;
      case 'climb':
        this.#climb(share);
        if (share >= 1) this.#begin('drip');
        break;
      case 'hauled':
        this.#rise(share);
        if (share >= 1) this.#begin('drip');
        break;
      case 'drip':
        if (passes(SHAKE_AT)) this.#onEvent('shake');
        if (share >= 1) this.#finish();
        break;
    }
  }

  #begin(phase: TumblePhase): void {
    this.#phase = phase;
    this.#time = 0;
    this.#from.copy(this.position);
    this.#fromYaw = this.#facing;
    if (phase === 'under') this.#onEvent('splash');
    else if (phase === 'climb' || phase === 'hauled') this.#onEvent('climb');
    else if (phase === 'drip') {
      this.position.copy(this.#out);
      this.#onEvent('out');
    }
  }

  #finish(): void {
    this.#over = true;
    this.#onEvent('done');
  }

  /** The feet slide up to the edge, and stop there: the rest of them does not. */
  #teeter(share: number): void {
    const { brink } = this.#fall;
    const slid = 1 - (1 - share) ** 3;
    between(this.position, this.#from, brink, slid);
    this.#turn(this.#inward, smoothstep(share, 0, 0.6));
  }

  /** Over the edge, or over the handlebar, and down onto the bed. */
  #fly(share: number, how: 'drop' | 'fling'): void {
    const { seat } = this.#fall;
    between(this.position, this.#from, seat, share);
    // Up a little, and then down all the faster.
    const fallen = how === 'fling' ? share ** 2.4 : share ** 2;
    this.position.y =
      lerp(this.#from.y, seat.y, fallen) + Math.sin(Math.min(share * 1.12, 1) * Math.PI) * ARC[how];
    this.#turn(this.#sitting, smoothstep(share, 0.05, 0.95));
  }

  #settle(share: number): void {
    const { seat } = this.#fall;
    between(this.position, this.#from, seat, smoothstep(share, 0, 0.5));
    this.#turn(this.#sitting, smoothstep(share, 0, 0.6));
  }

  #lookRound(): void {
    this.position.copy(this.#fall.seat);
    const back = this.#outward + ROUND.askew * this.side;
    this.#turn(back, smoothstep(this.#time, ROUND.from, ROUND.to));
  }

  /** Round to the bank, both hands on its edge; up, and over it. */
  #climb(share: number): void {
    const { hold } = this.#fall;
    const out = this.#out;
    this.#turn(this.#outward, smoothstep(share, 0, 0.24));
    const over = smoothstep(share, 0.44, 0.86);
    const near = smoothstep(share, 0, 0.26);
    const [x, z] = [lerp(this.#from.x, hold.x, near), lerp(this.#from.z, hold.z, near)];
    const y = lerp(this.#from.y, Math.max(hold.y, this.#from.y), near);
    this.position.set(
      lerp(x, out.x, over),
      lerp(y, out.y, smoothstep(share, 0.3, 0.68)),
      lerp(z, out.z, over),
    );
  }

  /** By both hands: up on their feet first, and then out in one go, and a step too far. */
  #rise(share: number): void {
    const out = this.#out;
    this.#turn(this.#outYaw, smoothstep(share, 0, 0.3));
    const over = smoothstep(share, 0.34, 0.8);
    const near = smoothstep(share, 0, 0.3);
    const [from, grip] = [this.#from, this.#grip];
    this.position.set(
      lerp(lerp(from.x, grip.x, near), out.x, over),
      lerp(lerp(from.y, Math.max(grip.y, from.y), near), out.y, smoothstep(share, 0.3, 0.66)),
      lerp(lerp(from.z, grip.z, near), out.z, over),
    );
  }

  /** How they face while they sit in the water. */
  get #sitting(): number {
    return this.#inward + TURNED[this.style] * this.side;
  }

  #turn(to: number, share: number): void {
    const { side } = this;
    let turn = wrapAngle(to - this.#fromYaw);
    // Right round one way or the other: always the way they have begun to whirl.
    if (this.style === 'spin' && this.#phase === 'drop' && turn * side < 0)
      turn += side * Math.PI * 2;
    this.#facing = this.#fromYaw + turn * share;
  }
}

/** Puts something so far between two places. */
function between(out: Vector3, from: Point3, to: Point3, share: number): void {
  out.set(lerp(from.x, to.x, share), lerp(from.y, to.y, share), lerp(from.z, to.z, share));
}
