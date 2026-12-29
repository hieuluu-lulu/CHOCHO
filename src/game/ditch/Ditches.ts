import { PLAYER_CONFIG } from '../../data/playerConfig';
import type { Spot } from '../navigation/Spot';
import type { CollisionWorld, Point3 } from '../physics/CollisionWorld';
import { CANAL_LEVEL, insideOf, type Channel } from '../world/terrain/Channel';

/** Which way it goes into a ditch at a spot, and how far in that spot is. */
export interface Bankside {
  readonly channel: Channel;
  /** How far inside of what was dug; negative before the edge. */
  readonly inside: number;
  /** Straight across it, from the nearer bank to the farther one. */
  readonly inX: number;
  readonly inZ: number;
}

/** Everything that somebody who falls in goes through, by the places where they do. */
export interface DitchFall {
  /** On the edge, where the feet slip. */
  readonly brink: Point3;
  /** On the bed, where they sit in the water. */
  readonly seat: Point3;
  /** Still in it, close to the bank: from here hands reach the edge. */
  readonly hold: Point3;
  /** On dry land again. */
  readonly out: Point3;
  /** Straight across, from the bank they came from; and the same from the one they get out on. */
  readonly inX: number;
  readonly inZ: number;
  readonly outX: number;
  readonly outZ: number;
}

/** By two hands out of a ditch: where whoever helps stands, and where that takes both of them. */
export interface Haul {
  /** On the very edge; and where they have stepped back to in the end. */
  readonly stand: Point3;
  readonly back: Point3;
  /** At the foot of the bank, from where hands meet; and on dry land, before whoever has pulled. */
  readonly grip: Point3;
  readonly out: Point3;
  /** Straight at the water from there. */
  readonly inX: number;
  readonly inZ: number;
}

const { radius: RADIUS, height: HEIGHT, stepHeight: STEP } = PLAYER_CONFIG;
/** Farther from the edge than this nobody has anything to do with a ditch. */
const MARGIN = 1.6;
/** As much water as this has to stand over the bed for somebody to fall into it. */
const DEEP = 0.26;
/** So far beyond the foot of the bank they sit, and the bank is climbed from this far inside. */
const ON_BED = 0.2;
const AT_BANK = 0.46;
/** They are put down so far outside of the bank; or on the crest of it, where it is wet behind. */
const BEYOND = 0.14;
const OUTSIDE = [1, 0.62, 0.3] as const;
/** Dry land is no lower than this, nor so high that nobody gets up there from the water. */
const [LOWEST, HIGHEST] = [-0.04, 0.45];
/** With no room there they go in, or get out, a little farther along, by turns on either side. */
const SHIFTS = [0, 0.4, -0.4, 0.8, -0.8, 1.3, -1.3, 1.9, -1.9, 2.6, -2.6] as const;

/** Whoever has been thrown off a bicycle comes down, and then gets out, so far to one side of it. */
const PAST = 0.5;
/** Whoever pulls stands so far outside of the edge, and in the end so far from whom they pulled. */
const HELPER = { stand: 0.12, apart: 1 } as const;
/** So far along the edge from where they get out somebody else may stand and look. */
const ASIDE = [1.2, -1.2, 1.8, -1.8] as const;

/**
 * The canals and ditches of an area, for whoever falls into one: where the edge is, where they
 * land, and where they get out again. A place without a way out does not count: there one wades,
 * as one does at a walk. It only answers questions, and allocates for a fall alone.
 */
export class Ditches {
  readonly #world: CollisionWorld;
  readonly #channels: readonly Channel[];
  readonly #bankside = { channel: null as Channel | null, inside: 0, inX: 0, inZ: 0 };

  constructor(world: CollisionWorld, channels: readonly Channel[]) {
    this.#world = world;
    this.#channels = channels;
  }

  get channels(): readonly Channel[] {
    return this.#channels;
  }

  /** The nearest edge within reach of a spot, reused from one call to the next; null with none. */
  near(x: number, z: number): Bankside | null {
    const found = this.#bankside;
    found.channel = null;
    found.inside = -MARGIN;
    for (const channel of this.#channels) {
      const inside = insideOf(channel, x, z);
      if (inside <= found.inside) continue;
      found.channel = channel;
      found.inside = inside;
    }
    const { channel } = found;
    if (!channel) return null;
    const { minX, maxX, minZ, maxZ } = channel;
    const along = liesAlongX(channel);
    found.inX = along ? 0 : x < (minX + maxX) / 2 ? 1 : -1;
    found.inZ = along ? (z < (minZ + maxZ) / 2 ? 1 : -1) : 0;
    return found as Bankside;
  }

  /** Whether the ground falls off into water ahead of a spot: not so on a crossing. */
  fallsOff({ channel, inside, inX, inZ }: Bankside, x: number, z: number): boolean {
    const ahead = bedFrom(channel) - inside;
    return this.#isDeep(x + inX * ahead, z + inZ * ahead);
  }

  /** Whether somebody stands in one, and not on anything that leads over it. */
  holds({ x, y, z }: Point3): boolean {
    return y < CANAL_LEVEL + 0.1 && (this.near(x, z)?.inside ?? -1) > 0;
  }

  /**
   * Where somebody ends up who falls in from a spot while they move so far along the edge, and
   * where they get out: on the bank they came from if at all possible. `far` is for whoever flies
   * in farther than their feet would take them, and past the bicycle that comes to lie where they
   * were. Null where there is no room for any of it.
   */
  fallFrom(
    x: number,
    z: number,
    leadX: number,
    leadZ: number,
    { far = false } = {},
  ): DitchFall | null {
    const edge = this.near(x, z);
    if (!edge) return null;
    const { channel, inside, inX, inZ } = edge;
    const half = halfOf(channel);
    const bed = bedFrom(channel);
    const seatAt = Math.min(half, bed + (far ? ON_BED * 2.4 : 0));
    const slid = liesAlongX(channel) ? leadX : leadZ;
    const past = far ? (slid < 0 ? -PAST : PAST) : 0;
    const lead = slid + past;
    const from = liesAlongX(channel) ? x : z;
    // Whoever is past the edge already, as after a jump, has nothing to lose their footing on.
    const brink =
      inside > channel.bank.lip
        ? { x, y: this.#ground(x, z), z }
        : this.#spot(edge, channel.bank.lip * 0.6, clampAlong(channel, from, slid * 0.3));
    for (const shift of SHIFTS) {
      const seat = this.#spot(edge, seatAt, clampAlong(channel, from, lead + shift));
      if (!this.#isRoomy(x, z, seat)) continue;
      for (const back of [1, -1]) {
        const way = this.#wayOut(channel, back * inX, back * inZ, seat, past * 1.2);
        if (!way) continue;
        return { brink, seat, ...way, inX, inZ, outX: back * inX, outZ: back * inZ };
      }
    }
    return null;
  }

  /** Where somebody can stand and look down at whoever has fallen in, and is not in their way. */
  lookout({ out, outX, outZ }: DitchFall): Point3 {
    for (const aside of ASIDE) {
      const [x, z] = [out.x + outZ * aside, out.z + outX * aside];
      if (this.#isDry(x, z)) return { x, y: this.#ground(x, z), z };
    }
    return out;
  }

  /**
   * Where a bicycle lies that has thrown its rider off at a spot: along the edge, on dry land.
   * Null where nothing like that is free.
   */
  layDown(x: number, z: number, out: number): Point3 | null {
    const edge = this.near(x, z);
    if (!edge) return null;
    const { inside, inX, inZ, channel } = edge;
    const alongX = liesAlongX(channel);
    for (const shift of SHIFTS) {
      const back = inside + out;
      const [atX, atZ] = [
        x - inX * back + (alongX ? shift : 0),
        z - inZ * back + (alongX ? 0 : shift),
      ];
      if (this.#isDry(atX, atZ)) return { x: atX, y: this.#ground(atX, atZ), z: atZ };
    }
    return null;
  }

  /**
   * How somebody who sits in a ditch is pulled out of it from the bank that `from` is on; null
   * where nobody can stand there.
   */
  haul(seat: Spot, from: Spot): Haul | null {
    const edge = this.near(seat.x, seat.z);
    if (!edge || edge.inside < 0) return null;
    const { channel } = edge;
    const alongX = liesAlongX(channel);
    const { minX, maxX, minZ, maxZ, bank } = channel;
    const [inX, inZ] = alongX
      ? [0, from.z < (minZ + maxZ) / 2 ? 1 : -1]
      : [from.x < (minX + maxX) / 2 ? 1 : -1, 0];
    const side: Bankside = { channel, inside: 0, inX, inZ };
    const outside = bank.out + BEYOND;
    for (const shift of SHIFTS.slice(0, 5)) {
      const along = (alongX ? seat.x : seat.z) + shift;
      const out = this.#spot(side, -outside, along);
      const back = this.#spot(side, -outside - HELPER.apart, along);
      if (!this.#isDry(out.x, out.z) || !this.#isDry(back.x, back.z)) continue;
      const stand = this.#spot(side, -HELPER.stand, along);
      const grip = this.#spot(side, Math.min(AT_BANK, halfOf(channel)), along);
      return { stand, back, grip, out, inX, inZ };
    }
    return null;
  }

  /** Whether the way from one spot to another leads over the land, and not through a ditch. */
  isDryWay(from: Spot, to: Spot): boolean {
    const far = Math.hypot(to.x - from.x, to.z - from.z);
    for (let at = 0; at <= far; at += 0.3) {
      const [x, z] = [
        from.x + ((to.x - from.x) * at) / Math.max(far, 1e-6),
        from.z + ((to.z - from.z) * at) / Math.max(far, 1e-6),
      ];
      if (this.#world.terrainHeight(x, z) < LOWEST) return false;
    }
    return true;
  }

  /** From the bed of a ditch onto one of its banks: `inX` and `inZ` point from there to the water. */
  #wayOut(
    channel: Channel,
    inX: number,
    inZ: number,
    seat: Point3,
    past: number,
  ): { hold: Point3; out: Point3 } | null {
    const alongX = liesAlongX(channel);
    const { minX, maxX, minZ, maxZ, bank } = channel;
    // The side of what was dug that this bank lies along.
    const side = alongX ? (inZ > 0 ? minZ : maxZ) : inX > 0 ? minX : maxX;
    for (const shift of SHIFTS.slice(0, 7)) {
      const along = clampAlong(channel, alongX ? seat.x : seat.z, past + shift);
      const at = (inside: number): Point3 => {
        const [x, z] = alongX ? [along, side + inZ * inside] : [side + inX * inside, along];
        return { x, y: this.#ground(x, z), z };
      };
      const hold = at(Math.min(AT_BANK, halfOf(channel)));
      if (!this.#isRoomy(seat.x, seat.z, hold, false)) continue;
      for (const share of OUTSIDE) {
        const out = at(-(bank.out * share + (share === 1 ? BEYOND : 0)));
        if (!this.#isDry(out.x, out.z) || out.y > HIGHEST) continue;
        const [low, high] = [Math.max(out.y, 0) + 0.02, Math.max(out.y, 0) + HEIGHT];
        if (!this.#world.isSegmentClear(hold.x, hold.z, out.x, out.z, RADIUS, low, high)) continue;
        return { hold, out };
      }
    }
    return null;
  }

  #spot({ channel, inX, inZ }: Bankside, inside: number, along: number): Point3 {
    const { minX, maxX, minZ, maxZ } = channel;
    const [x, z] = liesAlongX(channel)
      ? [along, inZ > 0 ? minZ + inside : maxZ - inside]
      : [inX > 0 ? minX + inside : maxX - inside, along];
    return { x, y: this.#ground(x, z), z };
  }

  /** Whether somebody fits into the water at a spot, and gets there from where they are. */
  #isRoomy(fromX: number, fromZ: number, { x, z, y }: Point3, deep = true): boolean {
    const world = this.#world;
    if (deep && !this.#isDeep(x, z)) return false;
    if (world.isOutOfBounds({ x, y, z })) return false;
    // Neither a wall of a culvert nor the boards of a bridge close by.
    if (!world.isCircleFree(x, z, RADIUS, y + 0.02, y + HEIGHT + 0.7)) return false;
    return world.isSegmentClear(fromX, fromZ, x, z, RADIUS, STEP, HEIGHT);
  }

  #isDeep(x: number, z: number): boolean {
    return this.#world.terrainHeight(x, z) < CANAL_LEVEL - DEEP;
  }

  /** Whether somebody can stand there with dry feet, and nothing else does. */
  #isDry(x: number, z: number): boolean {
    const world = this.#world;
    const y = this.#ground(x, z);
    if (y < LOWEST || world.isMire({ x, y, z }) || world.isOutOfBounds({ x, y, z })) return false;
    for (const channel of this.#channels) if (insideOf(channel, x, z) > 0) return false;
    return world.isCircleFree(x, z, RADIUS, y + 0.02, y + HEIGHT);
  }

  #ground(x: number, z: number): number {
    return this.#world.groundHeight(x, z, RADIUS - 0.01, HIGHEST);
  }
}

const liesAlongX = ({ minX, maxX, minZ, maxZ }: Channel): boolean => maxX - minX >= maxZ - minZ;

const halfOf = ({ minX, maxX, minZ, maxZ }: Channel): number =>
  Math.min(maxX - minX, maxZ - minZ) / 2;

/** How far inside of what was dug somebody sits on the bed who has slid down the nearer bank. */
function bedFrom(channel: Channel): number {
  const { bank, depth } = channel;
  return Math.min(bank.lip + (bank.height + depth) / bank.fall + ON_BED, halfOf(channel));
}

/** So far on along a ditch, but not into the walls at its ends. */
function clampAlong(channel: Channel, from: number, by: number): number {
  const { minX, maxX, minZ, maxZ } = channel;
  const [least, most] = liesAlongX(channel) ? [minX, maxX] : [minZ, maxZ];
  return Math.min(Math.max(from + by, least + 0.5), most - 0.5);
}
