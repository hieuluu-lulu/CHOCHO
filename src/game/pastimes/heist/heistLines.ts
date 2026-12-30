import { HEIST_RULES, type HeistPost, type HeistState } from '../../../../shared/sandalHeist';
import { DOG_PROFILES, YARD_DOGS, type YardDogId } from '../../../data/dogs';
import { HEIST_CONFIG as CONFIG, type HeistLine } from '../../../data/heist';
import type { PackMind, PackWatch } from '../../systems/PackWatch';

/** What the player has to know to be told how it stands. */
export interface HeistSituation {
  readonly state: HeistState;
  readonly post: HeistPost;
  /** How many pairs are in their arms. */
  readonly load: number;
  /** Whether a dog is after them; whether they are in its yard; and how sure it is of them. */
  readonly hunted: boolean;
  readonly inside: boolean;
  readonly doubt: number;
  readonly appetite: number;
  /** Seconds until they can whistle again. */
  readonly breath: number;
  /** Whether they are away from the yard for too long already. */
  readonly strays: boolean;
  readonly pack: Pick<PackWatch, 'mindOf'> | null;
}

/** Of what is told these are about a dog, and not about somebody who plays. */
const OF_DOGS: ReadonlySet<HeistLine> = new Set([
  ...(['listening', 'suspect', 'chased', 'bolted', 'warn'] as const),
]);
/** What has happened to the player comes before anything else. */
const URGENT: ReadonlySet<HeistLine> = new Set(['bitten', 'bolted']);

const { wave } = HEIST_RULES.fish;
const nameOf = (dog: YardDogId): string => DOG_PROFILES[dog].displayName;

/** How the round went that is over. */
export function outcomeOf({ ending }: HeistState): HeistLine {
  if (ending === 'full') return 'full';
  return ending === 'time-up' ? 'timeUp' : 'brokenOff';
}

/** What may go wrong just now; null while nothing does. */
function dangerOf({ hunted, inside, doubt, post, pack }: HeistSituation): HeistLine | null {
  if (hunted) return 'chased';
  if (inside && doubt > CONFIG.noticed.listens)
    return doubt > CONFIG.noticed.sure ? 'suspect' : 'listening';
  const heard = post === 'watches' && YARD_DOGS.some((dog) => pack?.mindOf(dog) === 'listens');
  return heard ? 'warn' : null;
}

/** What there is to do next. */
function taskOf(situation: HeistSituation): HeistLine {
  const { state, post, load, inside, appetite, pack, strays } = situation;
  if (state.phase === 'ready') return 'ready';
  if (strays) return 'comeBack';
  if (post === 'lures') {
    // One more wave, and they have had enough of it.
    if (appetite + wave >= 1) return 'tooMuch';
    const begging = YARD_DOGS.filter((dog) => pack?.mindOf(dog) === 'begs').length;
    return begging > 1 ? 'lured' : 'lure';
  }
  if (post === 'watches') return 'watch';
  if (load >= HEIST_RULES.arms) return 'handsFull';
  if (load > 0) return 'carry';
  return inside ? 'inYard' : 'sneak';
}

/**
 * What is told while a round goes on: what has just happened to the player, then what may go wrong,
 * then what has become of the others, and what there is to do next.
 */
export function lineOf(situation: HeistSituation, note: HeistLine | null): HeistLine {
  if (note && URGENT.has(note)) return note;
  const danger = dangerOf(situation);
  // Nobody can whistle twice in one breath.
  if (danger === 'warn' && situation.breath > 0) return note ?? 'whistled';
  return danger ?? note ?? taskOf(situation);
}

/** The dog that a line is about, by name; null for a line that is about none. */
export function dogOf(
  line: HeistLine,
  pack: Pick<PackWatch, 'mindOf'> | null,
  last: string | null,
): string | null {
  if (!OF_DOGS.has(line)) return null;
  const wanted: PackMind = line === 'chased' || line === 'bolted' ? 'after-them' : 'listens';
  const one = YARD_DOGS.find((dog) => pack?.mindOf(dog) === wanted);
  // The little one hears everything first, and is the first to lose its temper.
  return one ? nameOf(one) : (last ?? nameOf('coc'));
}
