import { Color } from 'three';

/** A colour as the renderer reckons with it: how much of red, green and blue, in linear light. */
export type Linear = readonly [red: number, green: number, blue: number];

/** So many are kept at most; a village has about half of that. */
const KEPT = 4096;
const known = new Map<string, Linear>();
const reader = new Color();

/**
 * Reads a colour as it is written in a style sheet. The same few hundred paint tens of thousands of
 * shapes, so whatever has been read is kept.
 */
export function linearOf(color: string): Linear {
  const found = known.get(color);
  if (found) return found;
  const { r, g, b } = reader.set(color);
  if (known.size >= KEPT) known.clear();
  const linear: Linear = [r, g, b];
  known.set(color, linear);
  return linear;
}
