import type { AudioSystem } from '../game/audio/AudioSystem';
import { BATCHES, loadRecordings } from '../game/audio/recordings';
import type { GameStatusSource } from './gameStore';

export interface RecordingWires {
  readonly audio: Pick<AudioSystem, 'addRecordings'>;
  readonly status: GameStatusSource;
  /** Where `public/assets/` is served. */
  readonly baseUrl: string;
  /** Gets the bytes of a file, and throws if it cannot. */
  readonly read: (url: string) => Promise<ArrayBuffer>;
}

/**
 * Has the recorded voices fetched, for which nobody waits. The dogs come at once, for they are the
 * first to be heard; everything else is many times as large and comes when the title is up, so
 * that it does not hold up the pictures that the world is built with.
 */
export function wireRecordings({ audio, status, baseUrl, read }: RecordingWires): void {
  const [first, ...others] = BATCHES;
  const fetchAll = (batches: typeof BATCHES): void => {
    for (const cues of batches)
      void loadRecordings(baseUrl, read, cues).then((files) => {
        audio.addRecordings(files);
      });
  };
  if (first) fetchAll([first]);
  const stop = status.subscribe(() => {
    if (status.getSnapshot().phase !== 'title') return;
    stop();
    fetchAll(others);
  });
}
