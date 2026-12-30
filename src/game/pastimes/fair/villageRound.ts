import { CARD_COUNT, CHOI_RULES, HAND_SIZE, HUT_COUNT } from '../../../../shared/baiChoi';
import { CHOI_CONFIG } from '../../../data/choi';
import { FAIR_HOURS } from '../../../data/fair';
import { createRandom } from '../../../utils/createRandom';

/** One of the things that happen while those of the village play among themselves. */
export interface VillageCall {
  /** What is called; null while the cards are dealt for the next round. */
  readonly card: number | null;
  /** The cards in every hut, and which of them had a flag before this one: a bit for each. */
  readonly hands: readonly (readonly number[])[];
  readonly flags: readonly number[];
  /** Which hut has it, and when they strike; null if nobody does. */
  readonly strikes: { readonly hut: number; readonly at: number } | null;
  /** Whoever believes that it is theirs. */
  readonly wrong: { readonly hut: number; readonly at: number } | null;
  readonly wins: boolean;
}

/** Fixes how they play: two rounds with a winner, and enough to laugh at. */
const VILLAGE_SEED = 8672;
/** Some of the cards nobody strikes for; and at some of them somebody is too eager. */
const SLEEPS = 0.1;
const EAGER = 0.22;
const ALL_FLAGS = 2 ** HAND_SIZE - 1;

const [FROM, TO] = FAIR_HOURS.choi;
let written: readonly VillageCall[] | null = null;

/**
 * The bài chòi of those of the village, for one evening. It goes by nothing but the hour, so that
 * everybody in a room sees the same.
 */
export function villageEvening(): readonly VillageCall[] {
  return (written ??= write(Math.ceil((TO - FROM) / CHOI_CONFIG.idle)));
}

/** Which of these it is at an hour, and since when; -1 while they do not play. */
export function villageCallAt(time: number): number {
  return time < FROM || time >= TO ? -1 : Math.floor((time - FROM) / CHOI_CONFIG.idle);
}
export const sinceVillageCall = (time: number): number => (time - FROM) % CHOI_CONFIG.idle;

function write(count: number): VillageCall[] {
  const random = createRandom(VILLAGE_SEED);
  const shuffled = (): number[] =>
    Array.from({ length: CARD_COUNT }, (_, card) => ({ card, at: random() }))
      .sort((one, other) => one.at - other.at)
      .map(({ card }) => card);
  const [soonest, latest] = CHOI_RULES.sitters;
  const calls: VillageCall[] = [];
  while (calls.length < count) {
    const deck = shuffled();
    const hands = Array.from({ length: HUT_COUNT }, () => deck.splice(0, HAND_SIZE));
    let flags = hands.map(() => 0);
    const none = { strikes: null, wrong: null, wins: false } as const;
    calls.push({ card: null, hands, flags, ...none });
    const tube = shuffled();
    for (let wins = false; !wins && calls.length < count;) {
      const card = tube.shift();
      if (card === undefined) break;
      const hut = hands.findIndex((hand) => hand.includes(card));
      const awake = hut >= 0 && random() >= SLEEPS;
      const at = CHOI_RULES.named + soonest + random() * (latest - soonest);
      const other = Math.floor(random() * HUT_COUNT);
      const eager = random() < EAGER && other !== hut;
      const flag = 1 << (hands[hut]?.indexOf(card) ?? 0);
      const after = awake ? flags.map((has, index) => (index === hut ? has | flag : has)) : flags;
      wins = awake && after[hut] === ALL_FLAGS;
      calls.push({
        ...{ card, hands, flags, wins },
        strikes: awake ? { hut, at } : null,
        // Before the name is said, and long enough before for everybody to laugh about it.
        wrong: eager ? { hut: other, at: 1.4 + random() * 1.4 } : null,
      });
      if (!awake && hut >= 0) tube.push(card);
      flags = after;
    }
  }
  return calls;
}
