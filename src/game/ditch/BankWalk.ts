import type { Spot } from '../navigation/Spot';
import type { CollisionWorld, Point3 } from '../physics/CollisionWorld';
import type { Channel } from '../world/terrain/Channel';
import type { Ditches, DitchFall } from './Ditches';

/** Along the crest of a bank, from where nobody sees somebody appear, to where they slip. */
export interface BankWalk {
  readonly from: Spot;
  readonly length: number;
  /** Which way it goes. */
  readonly dirX: number;
  readonly dirZ: number;
  readonly fall: DitchFall;
}

/** They slip so far from the player, in front of their eyes, and come from so far off. */
const SLIPS = { least: 6.5, most: 14 } as const;
const COMES = { least: 7, most: 30 } as const;
const STEP = 0.5;
/** So far along they slide while they slip, and from the ends of a ditch they keep away. */
const SLIDE = 0.35;
const FROM_END = 1.5;
/** This share of the bank is outside of where they put their feet. */
const ON_CREST = 0.15;
const CHILD = { radius: 0.24, step: 0.12, height: 1.2 } as const;
const [LOWEST, HIGHEST] = [-0.03, 0.4];
/** Looked at one after the other until one will do. */
const TRIES = 14;

/**
 * Looks for a stretch of a bank near the player for a child to balance along, and to slip off in
 * the end; null if there is none.
 */
export function findBankWalk(
  ditches: Ditches,
  world: CollisionWorld,
  player: Spot,
  sees: (x: number, z: number) => boolean,
  random: () => number,
): BankWalk | null {
  const slips: { readonly channel: Channel; readonly side: 1 | -1; readonly along: number }[] = [];
  for (const channel of ditches.channels) {
    const [least, most] = endsOf(channel);
    if (!isNear(channel, player)) continue;
    for (const side of [1, -1] as const)
      for (let along = least + FROM_END; along <= most - FROM_END; along += STEP * 2) {
        const { x, z } = crestOf(channel, side, along);
        const away = Math.hypot(x - player.x, z - player.z);
        if (away < SLIPS.least || away > SLIPS.most || !sees(x, z)) continue;
        slips.push({ channel, side, along });
      }
  }
  for (let tries = 0; tries < TRIES && slips.length > 0; tries += 1) {
    const [slip] = slips.splice(Math.floor(random() * slips.length), 1);
    if (!slip) break;
    const { channel, side, along } = slip;
    const first = random() < 0.5 ? 1 : -1;
    for (const dir of [first, -first]) {
      const from = unseenStart(channel, side, along, dir, world, sees);
      if (from === null) continue;
      const at = crestOf(channel, side, along);
      const [dirX, dirZ] = liesAlongX(channel) ? [dir, 0] : [0, dir];
      const fall = ditches.fallFrom(at.x, at.z, dirX * SLIDE, dirZ * SLIDE);
      // Whoever wants to help has to find a place to stand as well.
      if (!fall || !ditches.haul(fall.seat, at)) continue;
      return {
        from: crestOf(channel, side, from),
        length: Math.abs(along - from),
        dirX,
        dirZ,
        fall,
      };
    }
  }
  return null;
}

/** Back along the bank from where they slip, as far as it is free, until nobody looks there. */
function unseenStart(
  channel: Channel,
  side: 1 | -1,
  slip: number,
  dir: number,
  world: CollisionWorld,
  sees: (x: number, z: number) => boolean,
): number | null {
  const [least, most] = endsOf(channel);
  for (let far = 0; far <= COMES.most; far += STEP) {
    const along = slip - dir * far;
    if (along < least + FROM_END || along > most - FROM_END) return null;
    const { x, z } = crestOf(channel, side, along);
    const y = world.groundHeight(x, z, CHILD.radius, HIGHEST);
    const spot: Point3 = { x, y, z };
    if (y < LOWEST || world.isMire(spot) || world.isOutOfBounds(spot)) return null;
    if (!world.isCircleFree(x, z, CHILD.radius, y + CHILD.step, y + CHILD.height)) return null;
    if (far >= COMES.least && !sees(x, z)) return along;
  }
  return null;
}

const liesAlongX = ({ minX, maxX, minZ, maxZ }: Channel): boolean => maxX - minX >= maxZ - minZ;

const endsOf = (channel: Channel): readonly [least: number, most: number] =>
  liesAlongX(channel) ? [channel.minX, channel.maxX] : [channel.minZ, channel.maxZ];

function isNear({ minX, maxX, minZ, maxZ }: Channel, { x, z }: Spot): boolean {
  const [dx, dz] = [Math.max(minX - x, x - maxX, 0), Math.max(minZ - z, z - maxZ, 0)];
  return Math.hypot(dx, dz) < SLIPS.most;
}

/** On the crest of one of the two banks: 1 is the one with the lower coordinate. */
function crestOf(channel: Channel, side: 1 | -1, along: number): Spot {
  const { minX, maxX, minZ, maxZ, bank } = channel;
  const out = bank.out * ON_CREST;
  if (liesAlongX(channel)) return { x: along, z: side > 0 ? minZ - out : maxZ + out };
  return { x: side > 0 ? minX - out : maxX + out, z: along };
}
