import { HAT_CONFIG as CONFIG } from '../../../data/chances';
import type { Spot } from '../../navigation/Spot';
import type { Lie, Loose, LooseState } from './Loose';

interface Hop {
  readonly far: number;
  readonly high: number;
  readonly lasts: number;
}

const WAYS = 14;

/**
 * Nón lá on the wind: off the head in one high hop, on in shorter ones, spinning, and flat on the
 * ground at last; and whoever reaches for it sees it hop on once or twice more. It keeps to where
 * it can be picked up. Simulation only.
 */
export class LooseHat implements Loose {
  state: LooseState = 'theirs';
  x = 0;
  y = 0;
  z = 0;
  previousX = 0;
  previousY = 0;
  previousZ = 0;
  /** How far it has turned round, and how much it stands on its brim: 0 flat, 1 upright. */
  turn = 0;
  tilt = 0;
  readonly #lie: Lie;
  readonly #random: () => number;
  #hops: Hop[] = [];
  #at = 0;
  #fromX = 0;
  #fromY = 0;
  #fromZ = 0;
  #dirX = 0;
  #dirZ = 0;
  #teases = 0;

  constructor(lie: Lie, random: () => number) {
    [this.#lie, this.#random] = [lie, random];
  }

  /** Whether the wind could take it anywhere from there. */
  canFly(from: Spot): boolean {
    return this.#wayFrom(from, CONFIG.room.least) !== null;
  }

  escape(from: Spot & { readonly y: number }): void {
    const way = this.#wayFrom(from, CONFIG.room.least);
    this.#put(from.x, from.y, from.z);
    this.#teases = CONFIG.teases.times;
    if (!way) {
      this.state = 'lying';
      this.#put(from.x, this.#lie.floorAt(from.x, from.z), from.z);
      return;
    }
    this.#setOff(way.angle, shorten(CONFIG.hops, way.far));
  }

  step(dt: number, player: Spot): void {
    [this.previousX, this.previousY, this.previousZ] = [this.x, this.y, this.z];
    if (this.state === 'moving') this.#fly(dt);
    else if (this.state === 'lying') this.#tease(player);
  }

  pick(): void {
    this.state = 'held';
  }

  vanish(): void {
    this.state = 'gone';
  }

  /** On its owner's head. */
  wear(): void {
    this.state = 'theirs';
  }

  #put(x: number, y: number, z: number): void {
    [this.x, this.y, this.z] = [x, y, z];
    [this.previousX, this.previousY, this.previousZ] = [x, y, z];
  }

  #setOff(angle: number, hops: Hop[]): void {
    this.state = 'moving';
    this.#hops = hops;
    [this.#dirX, this.#dirZ] = [Math.cos(angle), Math.sin(angle)];
    this.#begin();
  }

  #begin(): void {
    this.#at = 0;
    [this.#fromX, this.#fromY, this.#fromZ] = [this.x, this.y, this.z];
  }

  #fly(dt: number): void {
    const hop = this.#hops[0];
    if (!hop) {
      this.state = 'lying';
      this.tilt = 0;
      this.y = this.#lie.floorAt(this.x, this.z);
      return;
    }
    this.#at = Math.min(this.#at + dt / hop.lasts, 1);
    const at = this.#at;
    this.x = this.#fromX + this.#dirX * hop.far * at;
    this.z = this.#fromZ + this.#dirZ * hop.far * at;
    const floor = this.#lie.floorAt(this.x, this.z);
    // From where it was down to the ground, over an arc.
    this.y = this.#fromY + (floor - this.#fromY) * at * at + 4 * hop.high * at * (1 - at);
    this.turn += CONFIG.spin * dt;
    const last = this.#hops.length === 1;
    this.tilt = last ? this.tilt * (1 - at) : Math.min(this.tilt + dt * 2.4, 0.8);
    if (at < 1) return;
    this.#hops.shift();
    this.#begin();
  }

  /** Nearly got it. */
  #tease(player: Spot): void {
    const { near, far, high, lasts } = CONFIG.teases;
    if (this.#teases <= 0 || Math.hypot(player.x - this.x, player.z - this.z) > near) return;
    this.#teases -= 1;
    const way = this.#wayFrom(this, far * 0.7, player);
    if (way) this.#setOff(way.angle, [{ far: Math.min(far, way.far), high, lasts }]);
  }

  /** The way on which there is most room, by chance if there is enough on several; null for none. */
  #wayFrom(
    from: Spot,
    least: number,
    before?: Spot,
  ): { readonly angle: number; readonly far: number } | null {
    const most = CONFIG.hops.reduce((sum, { far }) => sum + far, 0);
    const first = this.#random() * Math.PI * 2;
    let best: { angle: number; far: number } | null = null;
    for (let way = 0; way < WAYS; way += 1) {
      const angle = first + (way / WAYS) * Math.PI * 2;
      const [dirX, dirZ] = [Math.cos(angle), Math.sin(angle)];
      // Not back under the hands of whoever reaches for it.
      if (before && (from.x - before.x) * dirX + (from.z - before.z) * dirZ < 0) continue;
      const far = this.#roomOn(from, dirX, dirZ, most);
      if (far >= least && far > (best?.far ?? 0) + 0.5) best = { angle, far };
    }
    return best;
  }

  #roomOn({ x, z }: Spot, dirX: number, dirZ: number, most: number): number {
    const { step, radius } = CONFIG.room;
    let floor = this.#lie.floorAt(x, z);
    let free = 0;
    // Whoever wears it stands there themselves.
    for (let steps = 1; steps * step <= most; steps += 1) {
      const far = steps * step;
      const [toX, toZ] = [x + dirX * far, z + dirZ * far];
      if (far > 0.9 && !this.#lie.isFree(toX, toZ, radius, floor)) break;
      floor = this.#lie.floorAt(toX, toZ);
      free = far;
    }
    return free;
  }
}

/** The same hops, as far as there is room for them. */
function shorten(hops: readonly Hop[], room: number): Hop[] {
  const sum = hops.reduce((far, hop) => far + hop.far, 0);
  const share = Math.min(room / sum, 1);
  return hops.map((hop) => ({ ...hop, far: hop.far * share }));
}
