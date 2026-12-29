import type { EmoteId } from './emotes';
import type { ExpressionId } from './expressions';

/** A face that changes on the way: from this share of the gesture on it is this one. */
export type FaceTrack = readonly (readonly [from: number, face: ExpressionId])[];

/** With which face each gesture is shown off. */
export const EMOTE_FACES: Readonly<Record<EmoteId, ExpressionId | FaceTrack>> = {
  wave: 'happy',
  clap: 'happy',
  cheer: 'happy',
  greet: 'tender',
  laugh: 'laughing',
  dance: 'happy',
  sneak: 'cheeky',
  // Ú oà! Whoever looks for them behind their hands gets to see a laugh.
  peek: [
    [0, 'serene'],
    [0.4, 'laughing'],
    [0.9, 'serene'],
  ],
  beckon: 'happy',
  halt: 'tired',
  refuse: 'sorry',
  slump: 'sorry',
  squat: 'calm',
  'sit-back': 'serene',
  'hug-knees': 'sorry',
  gaze: 'curious',
  akimbo: 'proud',
  stretch: 'sleepy',
  scratch: 'curious',
  think: 'curious',
  cry: 'crying',
  stomp: 'angry',
  shrug: 'embarrassed',
  // It tickles, and tickles, and out it comes.
  sneeze: [
    [0, 'sleepy'],
    [0.52, 'straining'],
    [0.8, 'embarrassed'],
  ],
  shiver: 'cold',
  salute: 'determined',
  flex: 'proud',
  exercise: 'eager',
  'push-up': 'straining',
  flip: 'eager',
  plane: 'happy',
  hop: 'happy',
  robot: 'surprised',
  duck: 'cheeky',
  'kung-fu': 'determined',
  peace: 'happy',
};

/**
 * Out of breath: so many seconds of running at full speed do it, or a part of them again as soon
 * after; and standing still, or walking, one gets over it in so many.
 */
export const WINDED = { after: 7, over: 3.4, effort: 0.8, rests: 0.35 } as const;
