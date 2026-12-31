import { MathUtils } from 'three';

/** An angle brought into the half turn to either side of zero. */
export function wrapAngle(angle: number): number {
  return MathUtils.euclideanModulo(angle + Math.PI, Math.PI * 2) - Math.PI;
}

/** The yaw that looks along a direction; at yaw 0 one looks towards -Z. */
export function yawTowards(dx: number, dz: number): number {
  return Math.atan2(-dx, -dz);
}

/**
 * Where an animal is and how it holds itself, now and one step ago. The simulation writes it; the
 * view reads it, somewhere between the two.
 */
export class AnimalBody {
  x: number;
  y: number;
  z: number;
  yaw: number;
  readonly scale: number;
  /** Picks the colour of its coat or feathers. */
  readonly coat: number;
  previousX: number;
  previousY: number;
  previousZ: number;
  previousYaw: number;
  /** How far through a stride the legs are, in radians. */
  stride = 0;
  /** How much the legs swing: 0 standing, 1 at full step. */
  pace = 0;
  /** The head: 0 held up, 1 down at the ground. */
  bow = 0;
  /** The head turned aside, in radians. */
  look = 0;
  /** The wings: 0 folded, 1 spread and beating. */
  wings = 0;
  /** Spread wings held still: 0 beating, 1 gliding. */
  glide = 0;
  /** Leans into a turn, in radians: positive to its left. */
  bank = 0;
  afloat = false;
  /** Lying on its belly, or sitting on its haunches: 0 not at all, 1 altogether. */
  lie = 0;
  sit = 0;
  /** At a gallop the body rocks, up in front for more than 0; and a foreleg that scrapes the
   * ground swings forward for more than 0. Both in radians. */
  pitch = 0;
  paw = 0;
  /** How much higher its voice is than that of a grown one. */
  voice = 1;
  /** Whether it is gone for the night, to its coop or its tree, and nowhere to be seen. */
  away = false;

  constructor(x: number, y: number, z: number, yaw: number, scale = 1, coat = 0) {
    [this.x, this.y, this.z, this.yaw, this.scale, this.coat] = [x, y, z, yaw, scale, coat];
    [this.previousX, this.previousY, this.previousZ, this.previousYaw] = [x, y, z, yaw];
  }

  /** Call before anything moves in a step. */
  remember(): void {
    this.previousX = this.x;
    this.previousY = this.y;
    this.previousZ = this.z;
    this.previousYaw = this.yaw;
  }

  /** Turns towards a yaw, at most so many radians. Returns how much is left to turn. */
  turn(towards: number, most: number): number {
    const left = wrapAngle(towards - this.yaw);
    this.yaw += MathUtils.clamp(left, -most, most);
    return Math.abs(left) - Math.min(Math.abs(left), most);
  }

  /** Legs move with the ground covered; at rest they come to a stand. */
  walk(distance: number, strideLength: number, dt: number): void {
    this.stride += (distance / strideLength) * Math.PI * 2;
    this.pace = MathUtils.damp(this.pace, distance > 1e-5 ? 1 : 0, 9, dt);
  }

  distanceTo(x: number, z: number): number {
    return Math.hypot(this.x - x, this.z - z);
  }
}

/** Whoever the animals keep an eye on: the player. */
export interface Visitor {
  readonly x: number;
  readonly z: number;
  /** The way they go. */
  readonly facing: number;
  readonly speed: number;
  readonly riding: boolean;
}

/** What the animals know of the evening. */
export interface Dusk {
  /** Whether it is time to be home for the night. */
  readonly home: boolean;
  /** Whether the player would see it if one of them came or went there. */
  readonly sees: (x: number, z: number) => boolean;
}

/** What an animal can be heard to do. */
export type AnimalCall =
  | ('moo' | 'low' | 'meow' | 'cluck' | 'cackle' | 'crow' | 'quack' | 'flap')
  /** Behind the houses: pigs, one of them at its trough, chicks and ducklings. */
  | ('grunt' | 'squeal' | 'guzzle' | 'peep' | 'cheep');
export type OnCall = (call: AnimalCall, body: AnimalBody) => void;

/** A wait with chance in it. */
export function wait(
  { least, spread }: { readonly least: number; readonly spread: number },
  random: () => number,
): number {
  return least + random() * spread;
}
