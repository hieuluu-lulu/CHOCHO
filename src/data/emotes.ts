/**
 * What the player does for others to see, with the keys 1 to 6: a wave, clapping, a cheer, a
 * greeting with folded arms as children give it to their elders, a good laugh, and a dance.
 * Friends see them as they see every other movement.
 */
export const EMOTES = ['wave', 'clap', 'cheer', 'greet', 'laugh', 'dance'] as const;
/**
 * And these go with what is said in xóm chung (`PHRASES`): creeping up on somebody, the hands over
 * the eyes and off again, "come here", "wait for me", and "no, not now".
 */
export const SPOKEN_EMOTES = ['sneak', 'peek', 'beckon', 'halt', 'refuse'] as const;

/** And this comes by itself: the hands on the head, when the other side has scored. */
export const PLAY_EMOTES = ['slump'] as const;

/** All the others, sheet by sheet, as the board of gestures shows them: no sheet has more than 9. */
export const GESTURE_SHEETS = [
  { id: 'rest', gestures: ['squat', 'sit-back', 'hug-knees', 'gaze', 'akimbo'] },
  {
    id: 'mood',
    gestures: ['stretch', 'scratch', 'think', 'cry', 'stomp', 'shrug', 'sneeze', 'shiver'],
  },
  { id: 'sport', gestures: ['salute', 'flex', 'exercise', 'push-up', 'flip', 'plane', 'hop'] },
  { id: 'show', gestures: ['robot', 'duck', 'kung-fu', 'peace'] },
] as const;
export type GestureSheetId = (typeof GESTURE_SHEETS)[number]['id'];
export type GestureId = (typeof GESTURE_SHEETS)[number]['gestures'][number];
export const GESTURES: readonly GestureId[] = GESTURE_SHEETS.flatMap(({ gestures }) => gestures);

export type EmoteId =
  | (typeof EMOTES)[number]
  | (typeof SPOKEN_EMOTES)[number]
  | (typeof PLAY_EMOTES)[number]
  | GestureId;

/** Whoever sits, lies or stands about like this goes on with it until they walk off. */
const AS_LONG_AS_THEY_LIKE = Infinity;

/** For how long each lasts, in seconds. The wave is as long as it always was. */
export const EMOTE_TIME: Readonly<Record<Exclude<EmoteId, 'wave'>, number>> = {
  clap: 1.7,
  cheer: 1.8,
  greet: 1.7,
  laugh: 2.2,
  dance: 3.4,
  sneak: 2.4,
  peek: 2.2,
  beckon: 2,
  halt: 1.9,
  refuse: 1.8,
  slump: 2.4,
  squat: AS_LONG_AS_THEY_LIKE,
  'sit-back': AS_LONG_AS_THEY_LIKE,
  'hug-knees': AS_LONG_AS_THEY_LIKE,
  gaze: AS_LONG_AS_THEY_LIKE,
  akimbo: AS_LONG_AS_THEY_LIKE,
  stretch: 3.2,
  scratch: 2.4,
  think: 3.6,
  cry: 3.2,
  stomp: 2.2,
  shrug: 1.6,
  sneeze: 2.3,
  shiver: 2.6,
  salute: 2.2,
  flex: 3.6,
  /** Four exercises of eight counts each, as they do them in the school yard. */
  exercise: 23.7,
  'push-up': 6,
  flip: 1.25,
  plane: 4.2,
  hop: 3.2,
  robot: 5.4,
  duck: 6.4,
  'kung-fu': 4.8,
  /** As long as the camera takes, and the laugh after it. */
  peace: 4.6,
};

/** Whoever goes faster than this, in meters per second, has stopped showing off. */
export const EMOTE_STILL = 0.6;
