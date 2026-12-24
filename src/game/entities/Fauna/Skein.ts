import { CatmullRomCurve3, MathUtils, Vector3 } from 'three';
import { ANIMAL_CONFIG, type SkeinPlacement } from '../../../data/animals';
import { AnimalBody, wrapAngle, yawTowards } from './AnimalBody';

const CONFIG = ANIMAL_CONFIG.skein;
/** The route is looked up at points this far apart. */
const STEP = 2;

/**
 * Đàn cò bay: egrets on their way high over the fields, in a V behind the one that leads. They
 * follow a closed route, so that wherever one stands they come by every few minutes.
 */
export class Skein {
  readonly bodies: readonly AnimalBody[];
  readonly roving = true;
  readonly #points: readonly Vector3[];
  readonly #height: number;
  readonly #length: number;
  #lead: number;
  #clock: number;
  readonly #at = new Vector3();
  readonly #ahead = new Vector3();

  constructor({ route, count, height }: SkeinPlacement, random: () => number) {
    const curve = new CatmullRomCurve3(
      route.map(([x, z]) => new Vector3(x, 0, z)),
      true,
      'centripetal',
    );
    curve.arcLengthDivisions = route.length * 40;
    const parts = Math.max(8, Math.round(curve.getLength() / STEP));
    this.#points = curve.getSpacedPoints(parts).slice(0, parts);
    this.#length = parts * STEP;
    this.#height = height;
    this.#lead = random() * this.#length;
    this.#clock = random() * 10;
    this.bodies = Array.from({ length: count }, () => {
      const body = new AnimalBody(0, height, 0, 0, 1.05);
      body.wings = 1;
      body.pace = 1;
      return body;
    });
    this.#pose(0);
    for (const body of this.bodies) body.remember();
  }

  update(dt: number): void {
    this.#clock += dt;
    this.#lead = (this.#lead + CONFIG.speed * dt) % this.#length;
    this.#pose(dt);
  }

  #pose(dt: number): void {
    this.bodies.forEach((body, index) => {
      // The first leads; the others fall in to its left and right by turns.
      const rank = Math.ceil(index / 2);
      const side = index % 2 === 0 ? 1 : -1;
      const along = this.#lead - rank * CONFIG.behind;
      this.#lookUp(along, this.#at);
      this.#lookUp(along + 3, this.#ahead);
      const yaw = yawTowards(this.#ahead.x - this.#at.x, this.#ahead.z - this.#at.z);
      // None of them keeps its place quite exactly.
      const drift = Math.sin(this.#clock * 0.6 + index * 2.1) * 0.22;
      const beside = side * rank * CONFIG.beside + drift;
      body.x = this.#at.x + Math.cos(yaw) * beside;
      body.z = this.#at.z - Math.sin(yaw) * beside;
      body.y = this.#height + Math.sin(this.#clock * 0.5 + index) * 0.35 + rank * 0.12;
      if (dt > 0) {
        const lean = MathUtils.clamp(wrapAngle(yaw - body.yaw) / dt, -1, 1) * 0.5;
        body.bank = MathUtils.damp(body.bank, lean, 3, dt);
      }
      body.yaw = yaw;
      // They beat their wings for a while and glide for a while, one after the other.
      const gliding = Math.sin(this.#clock * 0.7 - rank * 0.5) > 0.45 ? 1 : 0;
      body.glide = dt > 0 ? MathUtils.damp(body.glide, gliding, 4, dt) : gliding;
    });
  }

  #lookUp(along: number, into: Vector3): void {
    const at = MathUtils.euclideanModulo(along, this.#length) / STEP;
    const index = Math.floor(at);
    const [from, to] = [
      this.#points[index % this.#points.length],
      this.#points[(index + 1) % this.#points.length],
    ];
    if (from && to) into.lerpVectors(from, to, at - index);
  }
}
