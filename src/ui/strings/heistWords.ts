import type { WordBy, WordLine } from '../../data/words';
import type { HeistStrings } from './viHeist';

export type HeistWordBy = Extract<WordBy, 'cu-li' | 'be-rom' | 'me-nay' | 'o-lua' | 'duong-the'>;
export type HeistWordLine = Extract<WordLine, `heist-${string}`>;

/** What people at the house of ông Cửu call out, as the lines of everyday life have it. */
export function heistLines({
  lure,
  watch,
  sneak,
  run,
  lost: [lost1 = '', lost2 = '', lost3 = ''],
  found: [found1 = '', found2 = '', found3 = ''],
}: HeistStrings['words']): Readonly<Record<HeistWordLine, string>> {
  return {
    ...{ 'heist-lure': lure, 'heist-watch': watch, 'heist-sneak': sneak, 'heist-run': run },
    ...{ 'heist-lost-1': lost1, 'heist-lost-2': lost2, 'heist-lost-3': lost3 },
    ...{ 'heist-found-1': found1, 'heist-found-2': found2, 'heist-found-3': found3 },
  };
}
