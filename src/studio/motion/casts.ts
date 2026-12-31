import { DOG_PROFILES } from '../../data/dogs';
import type { FigureLookId } from '../../data/figureLooks';
import { HEIST_VICTIMS } from '../../data/heist';
import { OUTFITS } from '../../data/outfits';
import { PUPPY_COATS } from '../../data/puppy';
import { viProgress } from '../../ui/strings/viProgress';
import { DOG_IDS, FIGURE_NAMES, PUPPY_COAT_NAMES } from '../assets/people';
import type { Cast } from './acts';

export interface Player {
  readonly id: string;
  readonly name: string;
}

const numbered = (name: string, ids: readonly number[]): Player[] =>
  ids.map((id, index) => ({ id: String(id), name: `${name} ${String(index + 1)}` }));

/** Who can be seen in which kind of motion; the first of them is who one sees. */
export const CASTS: Readonly<Record<Cast, readonly Player[]>> = {
  performer: [
    ...(Object.keys(FIGURE_NAMES) as FigureLookId[]).map((id) => ({ id, name: FIGURE_NAMES[id] })),
    ...OUTFITS.slice(1).map(({ id }) => ({ id: `outfit:${id}`, name: viProgress.outfits[id] })),
  ],
  /** Those who wait for their sandals, at lấy lại dép. */
  barefoot: HEIST_VICTIMS.map(({ name }, index) => ({ id: String(index), name })),
  /** At the stall of young animals. */
  seller: [{ id: 'o-lanh', name: 'O Lành' }],
  villager: numbered('Người', [3, 8, 12, 17, 21, 26, 31, 41]),
  dog: DOG_IDS.map((id) => ({ id, name: DOG_PROFILES[id].displayName })),
  puppy: PUPPY_COATS.map((id) => ({ id, name: PUPPY_COAT_NAMES[id] })),
  animal: numbered('Màu lông', [0, 1, 2]),
};
