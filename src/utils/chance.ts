/** Chance for a pair of numbers, such as a spot, from 0 to 1: the same for the same pair every time. */
export function chance(a: number, b: number): number {
  const value = Math.sin(a * 127.1 + b * 311.7) * 43758.5453;
  return value - Math.floor(value);
}
