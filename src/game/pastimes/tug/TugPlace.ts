import { TUG_CONFIG as CONFIG } from '../../../data/tug';
import type { TugPlayer, TugSide } from '../../../../shared/tugOfWar';
import type { Spot } from '../../navigation/Spot';
import type { Bounds } from '../../physics/CollisionWorld';
import type { Stand } from '../group/Stand';

/** Where kéo co is played: on open ground, with the rope from west to east. */
export interface TugPlace {
  /** The middle of the rope, over the line that is drawn there. */
  readonly middle: Spot;
  /** Where one asks for a game, and where the children stand about until then. */
  readonly meeting: Spot;
  readonly kids: readonly Stand[];
  /** Where the drum stands, and whoever beats it. */
  readonly drum: Spot;
  readonly drummer: Stand;
  /** All that the children walk on. */
  readonly ground: Bounds;
}

/** The way everybody of a side looks: at the other one. */
const facing = (side: TugSide): number => (side === 0 ? -Math.PI / 2 : Math.PI / 2);

/** Which of their side somebody is, from the middle, and how many there are. */
function rankOf(
  players: readonly TugPlayer[],
  who: number,
): { side: TugSide; at: number; of: number } | null {
  const me = players.find((player) => player.who === who);
  if (me?.role !== 'pulls') return null;
  const side = players.filter(({ side: each, role }) => each === me.side && role === 'pulls');
  return { side: me.side, at: side.findIndex((player) => player.who === who), of: side.length };
}

/** The place on the rope that somebody has; null for whoever does not pull. */
export function placeOnRope(
  { middle }: TugPlace,
  players: readonly TugPlayer[],
  who: number,
  rope: number,
): Stand | null {
  const rank = rankOf(players, who);
  if (!rank) return null;
  const { side, at, of } = rank;
  const apart = Math.min(CONFIG.apart, CONFIG.length / Math.max(of, 1));
  const out = CONFIG.first + at * apart;
  return {
    x: middle.x + rope + (side === 0 ? -out : out),
    // By turns on either side of the rope, close to it.
    z: middle.z + (at % 2 === 0 ? 0.13 : -0.13),
    yaw: facing(side),
  };
}
