import { RAID_CONFIG } from '../../../data/raid';
import type { Homegoer } from '../group/Homegoers';
import type { Granny } from './Granny';

/** Old legs: this much of the pace of the children. */
const UNHURRIED = 0.56;
/** But no slower than this, in meters per second. */
const LEAST = 0.95;

/** Bà Tám wakes up on her bamboo bed when it gets dark, rubs her eyes, and walks home. */
export function grannyGoesHome(granny: Granny): Homegoer {
  return {
    body: granny.body,
    home: granny.home,
    getReady() {
      if (granny.mood === 'dozing') granny.stay('waking');
      return granny.mood === 'waking' && granny.since > RAID_CONFIG.granny.wake;
    },
    setOut(way, pace, yaw = granny.body.facing) {
      granny.go(
        way,
        { ...(way.at(-1) ?? granny.body), yaw },
        'idle',
        Math.max(pace * UNHURRIED, LEAST),
      );
    },
    get arrived() {
      return granny.mood === 'idle';
    },
    comeBack() {
      granny.reset();
    },
  };
}
