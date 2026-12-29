import { readReviews, type ReviewStore } from './reviewStore';

/** Where the development server keeps the reviews in the project; see `studioDesk` in tooling. */
export const DESK_URL = '/__studio/reviews';
/** Whoever is still writing is not interrupted: it is sent this long after the last letter. */
const PAUSE = 800;

/**
 * On the development server everything that is said also goes into a file of the project,
 * `docs/review/reviews.json`, where whoever mends the game reads it. Elsewhere there is no such
 * server, and `onKept` is never told that it was kept.
 */
export function keepOnDesk(store: ReviewStore, onKept: (kept: boolean) => void): () => void {
  let timer: ReturnType<typeof setTimeout> | undefined;
  const send = async (): Promise<void> => {
    const response = await fetch(DESK_URL, {
      method: 'PUT',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify(store.getSnapshot()),
    });
    onKept(response.ok);
  };
  const later = (): void => {
    clearTimeout(timer);
    timer = setTimeout(() => {
      send().catch(() => {
        onKept(false);
      });
    }, PAUSE);
  };
  const start = async (): Promise<void> => {
    const response = await fetch(DESK_URL);
    if (response.ok) {
      const there = await response.text();
      store.merge(readReviews(there));
      // What was said while there was no desk goes to it now.
      if (store.isAheadOf(readReviews(there))) later();
    }
    onKept(response.ok);
  };
  start().catch(() => {
    onKept(false);
  });
  const stop = store.subscribe(later);
  return () => {
    clearTimeout(timer);
    stop();
  };
}
