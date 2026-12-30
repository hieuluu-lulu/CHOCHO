import type { ExpressionId } from '../../../data/expressions';
import type { FolkTask } from '../../../data/folk';
import { bellFace } from './bellFace';
import type { Folk } from './Folk';

/** From here on somebody waves, or shakes a fist, more than they do anything else. */
const MOSTLY = 0.3;
/** How awake a sleeper is with open eyes. */
const DROWSY = 0.35;

/**
 * Whether it is one of the moments, `share` of the time, that come round every so many seconds;
 * everybody has theirs at another time.
 */
function now({ clock, placement }: Folk, every: number, share: number): boolean {
  return (clock / every + placement.seed * 0.377) % 1 < share;
}

type Feeling = ExpressionId | ((folk: Folk) => ExpressionId);

const inGoodSpirits = (folk: Folk): ExpressionId => (now(folk, 11, 0.3) ? 'happy' : 'calm');
const atPlay = (folk: Folk): ExpressionId => (now(folk, 5, 0.4) ? 'laughing' : 'happy');

/** What is to be read in a face at each kind of work, while nothing else goes on. */
const AT_WORK: Readonly<Record<FolkTask, Feeling>> = {
  plant: 'busy',
  reap: 'busy',
  bundle: 'busy',
  pick: 'busy',
  rake: 'busy',
  weave: 'busy',
  water: 'busy',
  sweep: 'busy',
  row: 'busy',
  // The steam, and then a taste.
  cook: (folk) => (now(folk, 9, 0.25) ? 'happy' : 'busy'),
  // A load gets no lighter.
  carry: (folk) => (now(folk, 8, 0.35) ? 'tired' : 'calm'),
  serve: 'happy',
  stroll: inGoodSpirits,
  // Come and buy!
  sell: (folk) => (now(folk, 6, 0.4) ? 'chatting' : now(folk, 6, 0.65) ? 'happy' : 'calm'),
  chat(folk) {
    // Whoever talks moves their hands; the other one nods, or laughs.
    const { clock, placement } = folk;
    if (Math.sin(clock * 0.55 + placement.seed * Math.PI) > 0.05) return 'chatting';
    return now(folk, 13, 0.3) ? 'laughing' : inGoodSpirits(folk);
  },
  sit(folk) {
    if (folk.hold !== 'bowl') return now(folk, 9, 0.3) ? 'curious' : 'calm';
    return Math.sin(folk.clock * 1.25) > 0 ? 'eating' : 'calm';
  },
  lounge: (folk) => (now(folk, 16, 0.6) ? 'serene' : 'happy'),
  play: atPlay,
  splash: atPlay,
  volley: (folk) => (now(folk, 5, 0.6) ? 'eager' : 'happy'),
  swim: 'eager',
  float: 'serene',
  sing: 'singing',
  dance: (folk) => (now(folk, 6, 0.5) ? 'laughing' : 'happy'),
  pray: 'serene',
  kneel: 'serene',
  chant: 'serene',
  sleep: 'asleep',
};

/** Under a roof, while it pours: children have their fun, and everybody else is cold. */
function waitingFor(folk: Folk): ExpressionId {
  if (folk.placement.child === true) return now(folk, 7, 0.5) ? 'surprised' : 'happy';
  return now(folk, 9, 0.35) ? 'cold' : now(folk, 9, 0.6) ? 'curious' : 'calm';
}

/** What is to be read in the face of one of the crowd: what happens to them before what they do. */
export function feelingOf(folk: Folk): ExpressionId {
  const { waking } = folk;
  if (waking) return waking.up <= 0 ? 'asleep' : waking.up < 1 - DROWSY ? 'sleepy' : 'curious';
  if (folk.anger > MOSTLY) return 'scolding';
  if (folk.fright > 0) return 'scared';
  // A bell behind one's back! And then a look at who that was. Whoever prays lets it ring.
  const startled = bellFace(folk.aside, folk.ease !== 'rooted');
  if (startled) return startled;
  if (folk.pull > MOSTLY) return 'straining';
  if (folk.posing > MOSTLY) return folk.glee > MOSTLY ? 'laughing' : 'beaming';
  if (folk.mirth > MOSTLY) return 'laughing';
  if (folk.wave > MOSTLY || folk.lent > MOSTLY) return 'happy';
  if (folk.dismay > MOSTLY) return 'upset';
  if (folk.arms.hold > MOSTLY || folk.arms.reach > MOSTLY) return 'happy';
  if (folk.attending) return 'calm';
  if (folk.shelter === 'runs' || folk.shelter === 'stays')
    return folk.placement.child === true ? 'surprised' : 'straining';
  if (folk.shelter === 'under') return waitingFor(folk);
  if (folk.trip) return inGoodSpirits(folk);
  const feeling = AT_WORK[folk.placement.task];
  return typeof feeling === 'function' ? feeling(folk) : feeling;
}

/** Whether their lips move, though their face is at rest: a monk at his prayers. */
export const recites = ({ placement, atWork }: Folk): boolean =>
  placement.task === 'chant' && atWork;
