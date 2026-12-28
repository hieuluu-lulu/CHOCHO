import { BufferAttribute, BufferGeometry, Color, DynamicDrawUsage, MathUtils, Points } from 'three';
import { FIREWORK_HOURS } from '../../../data/tet';
import { createRandom } from '../../../utils/createRandom';
import type { Bounds } from '../../physics/CollisionWorld';
import { FIREWORK, fireworkShow, inTheAir, type Firework } from '../../pastimes/tet/fireworkShow';
import { CandleLight } from '../Story/lanternModels';

/** Fixes what goes up in one night. */
const SHOW_SEED = 206;
/** How large a spark is, with its glow. */
const SIZE = 5;
/** At most so many are in the air at once, each of so many stars with so many sparks behind it. */
const POOL = 9;
const STARS = 56;
const TRAIL = 4;
const PER = STARS * TRAIL;
/** A spark is so far behind the one before it, in seconds. */
const LAG = 0.075;
/** How far the stars fly, how the air holds them back, and how they fall. */
const FLIGHT = {
  peony: { speed: 25, drag: 1.9, fall: 1.7 },
  ring: { speed: 23, drag: 1.9, fall: 1.4 },
  willow: { speed: 17, drag: 1.35, fall: 4.6 },
} as const;
const COLORS = ['#FF4A3D', '#FFC83A', '#4FE08A', '#58B8FF', '#FF7AD0', '#FFF1C4'] as const;
const GOLDEN = '#FFB84A';
const { cos, sin, PI, exp } = Math;

/** Fireworks over the fields: every star has a tail, and all of them are one draw call. */
export class Fireworks {
  readonly object: Points;
  /** What is shot tonight. */
  readonly show: readonly Firework[];
  readonly #spots: BufferAttribute;
  readonly #tints: BufferAttribute;
  /** Per place in the pool: which way each star flies, and the colours, of the one that has it. */
  readonly #ways = new Float32Array(POOL * STARS * 3);
  readonly #colors = Array.from({ length: POOL }, () => [new Color(), new Color()] as const);
  readonly #owners = new Int32Array(POOL).fill(-1);
  readonly #geometry = new BufferGeometry();
  readonly #light = new CandleLight(SIZE, '#FFFFFF');

  constructor(sky: Bounds) {
    this.show = fireworkShow(sky, SHOW_SEED);
    const count = POOL * PER;
    this.#spots = new BufferAttribute(new Float32Array(count * 3), 3).setUsage(DynamicDrawUsage);
    this.#tints = new BufferAttribute(new Float32Array(count * 3), 3).setUsage(DynamicDrawUsage);
    this.#geometry.setAttribute('position', this.#spots).setAttribute('color', this.#tints);
    const { air } = this.#light;
    air.vertexColors = true;
    air.opacity = 1;
    air.toneMapped = false;
    this.object = new Points(this.#geometry, air);
    this.object.name = 'fireworks';
    this.object.frustumCulled = false;
    this.object.visible = false;
  }

  /** Draws the sky as it is at an hour, in seconds since sunrise. */
  update(hour: number): void {
    const time = hour - FIREWORK_HOURS[0];
    const [from, to] = inTheAir(this.show, time);
    this.object.visible = time >= 0 && to > from;
    if (!this.object.visible) return;
    for (let place = 0; place < POOL; place += 1) {
      let mine: Firework | undefined;
      // With more of them than places the oldest, which is nearly out, makes way.
      for (let index = from; index < to; index += 1)
        if (index % POOL === place) mine = this.show[index];
      if (mine) this.#draw(place, mine, time - mine.at);
      else this.#clear(place);
    }
    this.#spots.needsUpdate = true;
    this.#tints.needsUpdate = true;
  }

  dispose(): void {
    this.#geometry.dispose();
    this.#light.dispose();
  }

  #clear(place: number): void {
    if (this.#owners[place] === -2) return;
    this.#owners[place] = -2;
    this.#tints.array.fill(0, place * PER * 3, (place + 1) * PER * 3);
  }

  #draw(place: number, firework: Firework, age: number): void {
    if (this.#owners[place] !== firework.index) this.#prepare(place, firework);
    const { x, y, z, kind } = firework;
    const { rise, burn } = FIREWORK;
    const pair = this.#colors[place];
    if (!pair) return;
    if (age < rise) {
      this.#climb(place, x, y, z, age);
      return;
    }
    const { speed, drag, fall } = FLIGHT[kind];
    const since = age - rise;
    const left = 1 - since / burn;
    for (let star = 0; star < STARS; star += 1) {
      const way = (place * STARS + star) * 3;
      const [wx, wy, wz] = [
        this.#ways[way] ?? 0,
        this.#ways[way + 1] ?? 0,
        this.#ways[way + 2] ?? 0,
      ];
      const tint = pair[star % 3 === 0 ? 1 : 0];
      // Near its end a star flickers.
      const flicker = left < 0.4 ? 0.55 + 0.45 * sin(since * 38 + star * 2.1) : 1;
      for (let spark = 0; spark < TRAIL; spark += 1) {
        const then = Math.max(since - spark * LAG * (kind === 'willow' ? 2.4 : 1), 0);
        const flown = (speed * (1 - exp(-drag * then))) / drag;
        const down = ((fall * (then - (1 - exp(-drag * then)) / drag)) / drag) * 2;
        const flash = 1 + 1.3 * exp(-since * 9);
        const light = 1.45 * left ** 1.3 * flicker * flash * (1 - spark / TRAIL) ** 1.4;
        this.#spark(
          place * PER + star * TRAIL + spark,
          ...([x + wx * flown, y + wy * flown - down, z + wz * flown] as const),
          tint,
          light,
        );
      }
    }
  }

  /** On its way up: a spark with a tail that sways a little. */
  #climb(place: number, x: number, y: number, z: number, age: number): void {
    const pair = this.#colors[place];
    if (!pair) return;
    for (let index = 0; index < PER; index += 1) {
      const then = age - index * 0.022;
      const share = MathUtils.clamp(then / FIREWORK.rise, 0, 1);
      const up = 1 - (1 - share) ** 1.8;
      const lit = index < 22 && then > 0 ? (1 - index / 22) ** 1.5 * 1.5 : 0;
      this.#spark(place * PER + index, x + sin(then * 14) * 0.18, y * up, z, pair[1], lit);
    }
  }

  #spark(index: number, x: number, y: number, z: number, tint: Color, light: number): void {
    this.#spots.setXYZ(index, x, y, z);
    this.#tints.setXYZ(index, tint.r * light, tint.g * light, tint.b * light);
  }

  /** Which way every star of this one will fly, and in which colours. */
  #prepare(place: number, { index, kind, seed }: Firework): void {
    this.#owners[place] = index;
    const random = createRandom(seed);
    const [first, second] = this.#colors[place] ?? [];
    const pick = Math.floor(random() * COLORS.length);
    first?.set(kind === 'willow' ? GOLDEN : (COLORS[pick] ?? GOLDEN));
    second?.set(kind === 'willow' ? '#FFE3A6' : (COLORS[(pick + 2) % COLORS.length] ?? GOLDEN));
    // A ring is seen from the village: it lies across the view, a little tilted.
    const [tilt, turn] = [(random() - 0.5) * 1.2, (random() - 0.5) * 0.9];
    for (let star = 0; star < STARS; star += 1) {
      const at = (place * STARS + star) * 3;
      if (kind === 'ring') {
        const angle = (star / STARS) * PI * 2;
        const [dx, dy] = [cos(angle), sin(angle) * cos(tilt)];
        this.#ways.set([dx, dy, sin(angle) * sin(tilt) + dx * sin(turn)], at);
      } else {
        // Evenly all round, with a little of chance in how far each flies.
        const up = 1 - ((star + 0.5) / STARS) * 2;
        const level = Math.sqrt(1 - up * up);
        const far = 0.82 + random() * 0.18;
        const angle = star * 2.39996 + tilt;
        const [dx, dz] = [cos(angle) * level * far, sin(angle) * level * far];
        this.#ways.set([dx, up * far, dz], at);
      }
    }
  }
}
