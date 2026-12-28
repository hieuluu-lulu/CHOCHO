import { use } from 'react';
import { loadKit, type Kit } from './kit';

/** The paints of the game; whatever asks for them waits, under a `Suspense`, until they are here. */
export function useKit(): Kit {
  return use(loadKit());
}
