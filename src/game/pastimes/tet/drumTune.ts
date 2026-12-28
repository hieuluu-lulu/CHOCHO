/** What the troupe plays, over and over: tùng cheng tùng cheng tùng tùng cắc cheng. */
export type Beat = 'drum' | 'rim' | 'cymbals';
const TUNE: readonly Beat[] = [
  ...(['drum', 'cymbals', 'drum', 'cymbals', 'drum', 'drum', 'rim', 'cymbals'] as const),
];

/** Which beats each hand of the drummer has, and which the cymbals. */
export const HANDS = { left: [0, 4, 6], right: [2, 5], cymbals: [1, 3, 7] } as const;

export const beatAt = (count: number): Beat => TUNE[count % TUNE.length] ?? 'drum';

/** How far a hand is away from its next stroke, or its last: 0 as it strikes, 1 when it is up. */
export function raisedAt(beat: number, strokes: readonly number[]): number {
  const at = beat % TUNE.length;
  let away = 1;
  for (const stroke of strokes) {
    const apart = Math.abs(at - stroke);
    away = Math.min(away, Math.min(apart, TUNE.length - apart) / 0.75);
  }
  return Math.sin(away * Math.PI * 0.5);
}
