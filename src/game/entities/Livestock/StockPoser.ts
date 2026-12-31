import { Euler, MathUtils, Matrix4, Quaternion, Vector3 } from 'three';
import type { StockPart } from './stockParts';
import type { StockBody } from './StockBody';
import { posePart, poseRoot, STANCES } from './stockPose';

/** Works out where each part of somebody is, from how they hold themselves. */
export class StockPoser {
  // Reused for every part of every one of them.
  readonly #root = new Matrix4();
  readonly #joint = new Matrix4();
  readonly #neck = new Matrix4();
  readonly #at = new Vector3();
  readonly #pivot = new Vector3();
  readonly #size = new Vector3();
  readonly #turn = new Quaternion();
  readonly #angles = new Euler(0, 0, 0, 'YXZ');

  /** The trunk: it turns about its own middle, and comes to lie on its belly or its flank. */
  trunk(body: StockBody, feet: Readonly<Vector3>, yaw: number, time: number): void {
    const { middle, flank, hips, drop, sits } = STANCES[body.shape];
    const { scale, lie, flop, rear, sit } = body;
    const over = Math.abs(flop);
    const down = lie * (1 - over);
    poseRoot(body, yaw, time, this.#angles);
    this.#turn.setFromEuler(this.#angles);
    // It draws breath, slowly; with its feathers puffed up it is rounder than it is long.
    const breath = 1 + Math.sin(time * 2.1) * 0.012 * Math.max(lie, over);
    const puffed = 1 + body.fluff * 0.14;
    this.#size.set(puffed * breath, puffed * breath, 1 + body.fluff * 0.05).multiplyScalar(scale);
    // What it turns about: the middle of its trunk, or its hips once it stands up on its hind legs,
    // or sits.
    const hinged = Math.max(rear, sit);
    const high = MathUtils.lerp(middle, hips[1], hinged);
    const back = hips[0] * hinged;
    const pivot = this.#pivot.copy(feet);
    pivot.y += (MathUtils.lerp(high, flank, over) - down * drop - sit * sits[1]) * scale;
    pivot.x += Math.sin(yaw) * back * scale;
    pivot.z += Math.cos(yaw) * back * scale;
    this.#root.compose(pivot, this.#turn, this.#size);
    this.#root.multiply(this.#joint.makeTranslation(0, -high, -back));
  }

  /** One part of it, at one of its joints. The head comes before whatever hangs on it. */
  part(part: StockPart, number: number, body: StockBody, time: number): Matrix4 {
    const [x, y, z] = part.joints[number] ?? [0, 0, 0];
    posePart(part, number, body, time, this.#angles);
    this.#turn.setFromEuler(this.#angles);
    this.#joint.compose(this.#at.set(x, y, z), this.#turn, this.#size.setScalar(1));
    // An ear goes where the head goes; that one has just been posed.
    this.#joint.premultiply(part.hangs ? this.#neck : this.#root);
    if (part.role === 'head') this.#neck.copy(this.#joint);
    return this.#joint;
  }
}
