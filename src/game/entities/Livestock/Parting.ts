import { MathUtils } from 'three';
import { wrapAngle, type Visitor } from '../Fauna/AnimalBody';
import { StockBody } from './StockBody';

/** So long it takes to put one into a cage, and how high over the ground that is held. */
const LASTS = 0.4;
const CAGE = { high: 0.42, aside: 0.36, ahead: 0.12 } as const;
/** Nobody takes one from farther away. */
const REACH = 2.2;

/** One that is put into a cage: up it goes from where it stood, wings beating, to somebody's side. */
export class Parting {
  readonly body = new StockBody('hen', 0, 0, 0, 0);
  readonly #from = { x: 0, y: 0, z: 0, yaw: 0 };
  #time = LASTS;

  get busy(): boolean {
    return this.#time < LASTS;
  }

  begin(from: StockBody): void {
    const { body } = this;
    const { shape, scale, coat, x, y, z, yaw, mud } = from;
    [body.shape, body.scale, body.coat, body.mud] = [shape, scale, coat, mud];
    body.put(x, y, z, yaw);
    [this.#from.x, this.#from.y, this.#from.z, this.#from.yaw] = [x, y, z, yaw];
    this.#time = 0;
  }

  step(dt: number, visitors: readonly Visitor[]): void {
    if (!this.busy) return;
    const { body } = this;
    const from = this.#from;
    body.remember();
    this.#time += dt;
    let by: Visitor | null = null;
    let least = REACH;
    for (const visitor of visitors) {
      const away = Math.hypot(visitor.x - from.x, visitor.z - from.z);
      if (away < least) [by, least] = [visitor, away];
    }
    if (!by) {
      // Nobody has been there: whoever wonders has not seen it go.
      this.#time = LASTS;
      return;
    }
    const share = MathUtils.smoothstep(this.#time, 0, LASTS);
    const [sin, cos] = [Math.sin(by.facing), Math.cos(by.facing)];
    // The cage hangs at their left side.
    const x = by.x - cos * CAGE.aside - sin * CAGE.ahead;
    const z = by.z + sin * CAGE.aside - cos * CAGE.ahead;
    body.x = MathUtils.lerp(from.x, x, share);
    body.z = MathUtils.lerp(from.z, z, share);
    body.y = MathUtils.lerp(from.y, CAGE.high + from.y, share);
    body.yaw = from.yaw + wrapAngle(by.facing - from.yaw) * share;
    body.wings = Math.sin(share * Math.PI);
    body.kick = share;
  }
}
