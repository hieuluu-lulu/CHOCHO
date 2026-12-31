import { STOCK_CONFIG } from '../../data/livestock';
import { createRandom } from '../../utils/createRandom';

const { every, chance } = STOCK_CONFIG.escape;
/** Tells what pigs have in mind on one day from what they have on the next. */
const SEED = 7919;

/**
 * Which of these pigs gets out of its sty today, by its place there; null for none. The day alone
 * decides, so that nothing is won, or suffered twice, by loading the game again. `last` is the day on
 * which one got out before; 0 for never: the first one is bound to try.
 */
export function escapee(today: number, last: number, pigs: readonly number[]): number | null {
  if (pigs.length === 0 || (last > 0 && today - last < every)) return null;
  const random = createRandom(today * SEED);
  const tries = random() < chance;
  const which = pigs[Math.floor(random() * pigs.length)] ?? null;
  return tries || last === 0 ? which : null;
}
