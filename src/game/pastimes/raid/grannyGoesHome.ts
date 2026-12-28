import { FOLK_CONFIG } from '../../../data/folk';
import { RAID_CONFIG } from '../../../data/raid';
import type { Homegoer } from '../group/Homegoers';
import type { Granny } from './Granny';

/** Old legs: this much of the pace of others. */
const UNHURRIED = 0.8;

/** Bà Tám wakes up on her bamboo bed when it gets dark, rubs her eyes, and walks home. */
export function grannyGoesHome(granny: Granny): Homegoer {
  return {
    body: granny.body,
    home: granny.home,
    getReady() {
      if (granny.mood === 'dozing') granny.stay('waking');
      return granny.mood === 'waking' && granny.since > RAID_CONFIG.granny.wake;
    },
    setOut(way) {
      const goal = { ...(way.at(-1) ?? granny.body), yaw: granny.body.facing };
      granny.go(way, goal, 'idle', FOLK_CONFIG.homeward.least * UNHURRIED);
    },
    get arrived() {
      return granny.mood === 'idle';
    },
    comeBack() {
      granny.reset();
    },
  };
}
