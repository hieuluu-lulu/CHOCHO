/**
 * What the player does for others to see, with the keys 1 to 6: a wave, clapping, a cheer, a
 * greeting with folded arms as children give it to their elders, a good laugh, and a dance.
 * Friends see them as they see every other movement.
 */
export const EMOTES = ['wave', 'clap', 'cheer', 'greet', 'laugh', 'dance'] as const;
export type EmoteId = (typeof EMOTES)[number];

/** For how long each lasts, in seconds. The wave is as long as it always was. */
export const EMOTE_TIME: Readonly<Record<Exclude<EmoteId, 'wave'>, number>> = {
  clap: 1.7,
  cheer: 1.8,
  greet: 1.7,
  laugh: 2.2,
  dance: 3.4,
};

/** Whoever goes faster than this, in meters per second, has stopped showing off. */
export const EMOTE_STILL = 0.6;
