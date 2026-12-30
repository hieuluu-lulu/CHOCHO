import type { GestureId } from '../../../../data/emotes';
import type { Gesture } from './limbs';
import { cry, scratch, shiver, shrug, sneeze, stomp, stretch, think } from './mood';
import { akimbo, gaze, hugKnees, sitBack, squat } from './rest';
import { duck, kungFu, peace, robot } from './show';
import { exercise, flex, flip, hop, plane, pushUp, salute } from './sport';

/** How each gesture of the board is made. */
export const GESTURE_POSES: Readonly<Record<GestureId, Gesture>> = {
  squat,
  'sit-back': sitBack,
  'hug-knees': hugKnees,
  gaze,
  akimbo,
  stretch,
  scratch,
  think,
  cry,
  stomp,
  shrug,
  sneeze,
  shiver,
  salute,
  flex,
  exercise,
  'push-up': pushUp,
  flip,
  plane,
  hop,
  robot,
  duck,
  'kung-fu': kungFu,
  peace,
};
