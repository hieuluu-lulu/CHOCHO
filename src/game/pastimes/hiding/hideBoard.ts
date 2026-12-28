import type { HideState } from '../../../../shared/hideAndSeek';
import { HIDE_RULES, isKid } from '../../../../shared/hideAndSeek';
import type { HideBoard } from '../../GameplayHud';

/** One counts in fives, up to a hundred, however long that takes. */
const COUNTS = { step: 5, to: 100 } as const;

/** What is said aloud just now by whoever counts: five, ten, fifteen. */
function saying(state: HideState, left: number): number {
  const { people, kids } = HIDE_RULES.count;
  const forPeople = state.players.some(({ who, role }) => role === 'hides' && !isKid(who));
  const share = 1 - Math.max(left, 0) / (forPeople ? people : kids);
  const { step, to } = COUNTS;
  return Math.min(Math.max(Math.ceil((share * to) / step), 1) * step, to);
}

/** What the HUD shows of the game: the time that is left, and how it stands with everybody. */
export function drawBoard(
  state: HideState | null,
  left: number,
  self: number,
  blind: boolean,
  nameOf: (who: number) => string,
): HideBoard | null {
  if (!state) return null;
  const { phase, players } = state;
  return {
    phase,
    seconds: Math.max(Math.ceil(left), 0),
    blind: blind ? saying(state, left) : null,
    roster: players.map(({ who, role, points }) => ({
      ...{ who, role, points, name: nameOf(who), me: who === self },
    })),
  };
}

export function isSameBoard(one: HideBoard | null, other: HideBoard | null): boolean {
  if (!one || !other) return one === other;
  return (
    one.phase === other.phase &&
    one.seconds === other.seconds &&
    one.blind === other.blind &&
    one.roster.length === other.roster.length &&
    one.roster.every(({ who, role, points, name }, index) => {
      const same = other.roster[index];
      return (
        same?.who === who && same.role === role && same.points === points && same.name === name
      );
    })
  );
}
