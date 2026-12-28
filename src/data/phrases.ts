import type { EmoteId } from './emotes';

/**
 * What can be said to strangers in xóm chung: these and nothing else, so that nobody has to be
 * shielded from anybody. They go by their order here, which is what is sent; every window has the
 * words in its own language. Whoever says one makes the gesture that goes with it.
 */
export const PHRASES = [
  { id: 'hello', emote: 'wave' },
  { id: 'dogs', emote: 'sneak' },
  { id: 'hide', emote: 'peek' },
  { id: 'ride', emote: 'beckon' },
  { id: 'follow', emote: 'beckon' },
  { id: 'wait', emote: 'halt' },
  { id: 'yes', emote: 'cheer' },
  { id: 'later', emote: 'refuse' },
  { id: 'great', emote: 'clap' },
  { id: 'haha', emote: 'laugh' },
  { id: 'thanks', emote: 'greet' },
  { id: 'bye', emote: 'wave' },
  // Heard and understood all year round, and said at Tết: see `tet.ts`.
  { id: 'new-year', emote: 'greet', season: 'tet' },
] as const satisfies readonly {
  readonly id: string;
  readonly emote: EmoteId;
  readonly season?: 'tet';
}[];

export type PhraseId = (typeof PHRASES)[number]['id'];
