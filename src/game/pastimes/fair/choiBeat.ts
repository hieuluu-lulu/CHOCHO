import { CHOI_RULES } from '../../../../shared/baiChoi';

/** How anh Hiệu goes about a card, in seconds since the one before is done with. */
export const CALL = {
  /** The tube is shaken, and a card comes out of it. */
  drawn: 0.62,
  /** From when on he sings the first line of the verse, and the second one. */
  sings: [0.8, 2.7],
  /** The band plays under it at this pace, until he says the name. */
  pulse: 0.476,
} as const;

/** The mõ is struck so many times for a card, so many seconds apart; and rattles for a win. */
export const STRIKE = { times: 3, apart: 0.17, wins: 13, rattle: 0.11 } as const;
/** So long somebody is beside themselves with joy, and everybody laughs at a wrong strike. */
export const JOY = 1.6;
export const TRIUMPH = 4.5;
export const LAUGHS = 2.4;

/** How many lines of the verse have been sung, or are being sung. */
export function sungAt(since: number): number {
  const [first, second] = CALL.sings;
  return (since >= first ? 1 : 0) + (since >= second ? 1 : 0);
}

/** Whether he has said its name. */
export const isNamed = (since: number): boolean => since >= CHOI_RULES.named;

/** Which beat of the band it is; -1 while it is silent. */
export function pulseAt(since: number): number {
  if (since < CALL.drawn || isNamed(since)) return -1;
  return Math.floor((since - CALL.drawn) / CALL.pulse);
}
