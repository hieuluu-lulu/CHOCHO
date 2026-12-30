import type { ChoiShow } from './ChoiShow';

/**
 * What whoever is in a hut of bài chòi does with their body, or on the ladder up to it. Times are
 * seconds since something; Infinity if it never was.
 */
export interface HutActing {
  /** How far up the ladder they are, from 0 to 1; null on the ground, and once they are up. */
  rung: number | null;
  /** How far they have sat down, from 0 to 1. */
  sits: number;
  /** Since they struck the mõ, since it turned out to be wrong, and since they have won. */
  struck: number;
  wrong: number;
  won: number;
  /** Since they have begun to laugh at somebody else. */
  laughs: number;
  /** Since they were given their cards, which they put into the rack one by one. */
  dealt: number;
  /** Whether a verse is sung that they listen to. */
  listens: boolean;
  /** How far they turn their head to what goes on, to the left for positive. */
  look: number;
  /** Tells how one laughs, and when one looks at one's cards, from how the others do. */
  seed: number;
}

export const createHutActing = (seed = 0): HutActing => ({
  ...{ rung: null, sits: 0, struck: Infinity, wrong: Infinity, won: Infinity },
  ...{ laughs: Infinity, dealt: Infinity, listens: false, look: 0, seed },
});

/** No neck turns farther than this. */
const FARTHEST = 1.1;

/** Writes what whoever sits in a hut does for all of it that can be told from outside. */
export function actIn(show: ChoiShow, hut: number, looks: readonly number[], out: HutActing): void {
  const own = show.huts[hut];
  if (!own) return;
  [out.struck, out.wrong, out.won] = [own.struck, own.wrong, own.won];
  out.laughs = show.laughedAt === hut ? Infinity : show.laughing;
  out.dealt = show.scene === 'ready' ? show.since : Infinity;
  out.listens = show.scene === 'call' && !show.named;
  // To anh Hiệu; or to whomever everybody laughs at, or claps for.
  const about = out.laughs < 2.4 ? show.laughedAt : (show.struck ?? -1);
  const look = (about !== hut ? looks[about] : undefined) ?? looks[looks.length - 1] ?? 0;
  out.look = Math.min(Math.max(look, -FARTHEST), FARTHEST);
}
