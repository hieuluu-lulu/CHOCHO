import {
  MathUtils,
  Quaternion,
  Vector3,
  type DataTexture,
  type Matrix4,
  type Object3D,
} from 'three';
import type { Spot } from '../../navigation/Spot';
import { HAND_DROP } from '../Player/playerRig';
import type { BoneOf } from './BoneOf';
import { createDriedFish, createFishBones, createRod, createString, ROD } from './fishShapes';
import { LooseThings } from './LooseThings';
import { Pendulum } from './Pendulum';

/** So many can stand at the gate with a fish of their own. */
const RODS = 4;
const PARTS = 3;
const TREAT = RODS * PARTS;
const BONES = TREAT + 1;
const STRING = 0.4;
/** So far the rod is tipped up from where the forearm points, and out to the side. */
const TIP = 0.7;
const OUT = 0.72;
/** Brought out, and put away, so fast. */
const DAMPING = 13;
/** Thrown for so long; eaten bit by bit; and then there are only bones, for a while. */
const FLIGHT = 0.7;
const LASTS = { eaten: 8.5, bones: 40 } as const;
/** Three dogs are to have something of it. */
const TREAT_SIZE = 1.35;
const LINES = { rod: 0.008, string: 0, fish: 0.011, bones: 0.008 } as const;

const UP = new Vector3(0, 1, 0);
const DOWN = new Vector3(0, -1, 0);
/** From along the forearm, whose hand is towards -Y, up to where the rod points. */
const GRIP = new Quaternion().setFromUnitVectors(
  UP,
  new Vector3(Math.sin(OUT), -Math.cos(TIP) * Math.cos(OUT), -Math.sin(TIP) * Math.cos(OUT)),
);
const FLAT = new Quaternion().setFromAxisAngle(new Vector3(1, 0, 0), Math.PI / 2);

interface Rod {
  who: number | null;
  shown: number;
  readonly swing: Pendulum;
  readonly tip: Vector3;
}

const unused = new Vector3();
const speed = new Vector3();
const hang = new Vector3();
const twist = new Quaternion();
const around = new Quaternion();
const spun = (angle: number): Quaternion => around.setFromAxisAngle(UP, angle);

/**
 * Cá khô on a string, at the end of a bamboo cane, in the right hand of everybody who stands at the
 * gate; and the one that the dogs get in the end.
 */
export class LureView {
  readonly #things: LooseThings;
  readonly #rods: readonly Rod[];
  readonly #treat = { from: new Vector3(), at: new Vector3(), since: Infinity };

  constructor(treat: Spot, floor: number, tones: DataTexture) {
    const rod = (): { geometry: ReturnType<typeof createRod>; line: number }[] => [
      { geometry: createRod(), line: LINES.rod },
      { geometry: createString(), line: LINES.string },
      { geometry: createDriedFish(), line: LINES.fish },
    ];
    this.#things = new LooseThings(
      'heist-lure',
      [
        ...Array.from({ length: RODS }, rod).flat(),
        { geometry: createDriedFish(), line: LINES.fish },
        { geometry: createFishBones(), line: LINES.bones },
      ],
      tones,
    );
    this.#rods = Array.from({ length: RODS }, () => ({
      ...{ who: null, shown: 0, swing: new Pendulum(STRING), tip: new Vector3() },
    }));
    this.#treat.at.set(treat.x, floor + 0.03, treat.z);
    for (let index = 0; index <= BONES; index += 1) this.#things.hide(index);
  }

  get object(): Object3D {
    return this.#things.object;
  }

  setDetail(outline: boolean, shadow: boolean): void {
    this.#things.setDetail(outline, shadow);
  }

  /** Where somebody's fish hangs now; null for whoever has none. */
  fishOf(who: number): Vector3 | null {
    const index = this.#rods.findIndex((rod) => rod.who === who && rod.shown > 0.5);
    return index < 0 ? null : this.#things.at(index * PARTS + 2).position;
  }

  /** The dogs have earned it: it is thrown to them, by whoever still has one, or over the gate. */
  give(gate: Spot): void {
    const rod = this.#rods.find(({ who }) => who !== null);
    if (rod) this.#treat.from.copy(rod.swing.bob);
    else this.#treat.from.set(gate.x, this.#treat.at.y + 0.9, gate.z);
    this.#treat.since = 0;
  }

  /** A new round: nothing lies there any more. */
  clear(): void {
    this.#treat.since = Infinity;
  }

  /** One picture: `lurers` are those at the gate, by their numbers. */
  update(dt: number, lurers: readonly number[], bonesOf: (who: number) => BoneOf | null): void {
    this.#assign(lurers);
    this.#rods.forEach((rod, index) => {
      const holds = rod.who !== null && lurers.includes(rod.who);
      rod.shown = MathUtils.damp(rod.shown, holds ? 1 : 0, DAMPING, dt);
      const bones = rod.who === null ? null : bonesOf(rod.who);
      const hand = bones?.('right-forearm') ?? null;
      if (!hand || rod.shown < 0.02) {
        for (let part = 0; part < PARTS; part += 1) this.#things.hide(index * PARTS + part);
        rod.swing.still();
        if (!holds) rod.who = null;
        return;
      }
      this.#hold(rod, index, hand, dt);
    });
    this.#lie(dt);
  }

  dispose(): void {
    this.#things.dispose();
  }

  /** Whoever comes to the gate takes a rod that nobody has. */
  #assign(lurers: readonly number[]): void {
    for (const who of lurers) {
      if (this.#rods.some((rod) => rod.who === who)) continue;
      const free = this.#rods.find((rod) => rod.who === null);
      if (free) free.who = who;
    }
  }

  #hold({ swing, tip, shown }: Rod, index: number, hand: Matrix4, dt: number): void {
    const rod = this.#things.at(index * PARTS);
    const string = this.#things.at(index * PARTS + 1);
    const fish = this.#things.at(index * PARTS + 2);
    // As large for a child as for a grown-up: only where the hand is counts, and how it is turned.
    hand.decompose(unused, rod.quaternion, speed);
    rod.quaternion.multiply(GRIP);
    rod.position.set(0, -HAND_DROP, 0).applyMatrix4(hand);
    rod.scale.setScalar(shown);
    tip
      .set(0, ROD.length * shown, 0)
      .applyQuaternion(rod.quaternion)
      .add(rod.position);
    // As long as it is being brought out it only hangs there, or it would be flung over the rod.
    if (shown < 0.9) swing.still();
    swing.update(dt, tip);
    hang.subVectors(swing.bob, tip);
    const long = Math.max(hang.length(), 1e-3);
    string.position.copy(tip);
    string.quaternion.setFromUnitVectors(DOWN, hang.multiplyScalar(1 / long));
    string.scale.set(1, long * shown, 1);
    // The fish hangs on, and turns round itself the more it swings.
    fish.position.copy(swing.bob);
    swing.speed(speed);
    const turn = Math.atan2(speed.x, speed.z) * Math.min(speed.length() * 0.6, 1);
    twist.copy(string.quaternion).multiply(spun(turn + 0.5));
    fish.quaternion.slerp(twist, 1 - Math.exp(-7 * dt));
    fish.scale.setScalar(shown);
  }

  /** What the dogs got: in the air, on the ground, less and less of it, and its bones. */
  #lie(dt: number): void {
    const { from, at } = this.#treat;
    this.#treat.since += dt;
    const { since } = this.#treat;
    const fish = this.#things.at(TREAT);
    const bones = this.#things.at(BONES);
    const eaten = (since - FLIGHT) / LASTS.eaten;
    if (since > FLIGHT + LASTS.eaten + LASTS.bones || since === Infinity) {
      fish.scale.setScalar(0);
      bones.scale.setScalar(0);
      return;
    }
    const share = Math.min(since / FLIGHT, 1);
    fish.position.lerpVectors(from, at, share);
    fish.position.y += 0.8 * 4 * share * (1 - share);
    fish.quaternion.copy(spun(0.6 + (1 - share) * 7)).multiply(FLAT);
    bones.position.copy(at);
    bones.quaternion.copy(fish.quaternion);
    // From its tail to its head; there is a tug at it with every bite.
    const left = 1 - MathUtils.clamp(eaten, 0, 1);
    const tug = eaten > 0 && left > 0 ? Math.sin(since * 17) * 0.05 * left : 0;
    fish.position.x += tug * 0.3;
    fish.scale.set(0.4 + left * 0.6, left, 0.4 + left * 0.6).multiplyScalar(TREAT_SIZE);
    if (left < 0.06) fish.scale.setScalar(0);
    const gone = MathUtils.clamp((since - FLIGHT - LASTS.eaten - LASTS.bones + 1) / 1, 0, 1);
    bones.scale.setScalar(eaten > 0.35 ? (1 - gone) * TREAT_SIZE : 0);
    if (eaten > 0.35) bones.position.y = at.y - 0.012;
  }
}
