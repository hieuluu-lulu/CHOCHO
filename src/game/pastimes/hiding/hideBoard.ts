import { HIDE_RULES, isKid, type HideState } from '../../../../shared/hideAndSeek';

/** One counts in fives, up to a hundred, however long that takes. */
const COUNTS = { step: 5, to: 100 } as const;

/** What is said aloud just now by whoever counts, `left` seconds before the end: five, ten... */
export function countSaid(state: HideState, left: number): number {
  const { people, kids } = HIDE_RULES.count;
  const forPeople = state.players.some(({ who, role }) => role === 'hides' && !isKid(who));
  const share = 1 - Math.max(left, 0) / (forPeople ? people : kids);
  const { step, to } = COUNTS;
  return Math.min(Math.max(Math.ceil((share * to) / step), 1) * step, to);
}
