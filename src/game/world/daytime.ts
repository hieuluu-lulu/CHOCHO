import { Color, MathUtils, type ColorRepresentation } from 'three';

/**
 * The time of day as everything under the sky is told it: 0 is late morning, 1 is the golden hour
 * of an evening, and 2 is night.
 */
export const NIGHT = 2;

/** A colour as it is by day, in the evening and at night. */
export interface DaytimeColors {
  readonly day: Color;
  readonly evening: Color;
  readonly night: Color;
}

export const daytimeColors = (
  day: ColorRepresentation,
  evening: ColorRepresentation,
  night: ColorRepresentation,
): DaytimeColors => ({
  day: new Color(day),
  evening: new Color(evening),
  night: new Color(night),
});

/** Sets `target` to what the colour is at that time. Returns it. */
export function colorAt(
  target: Color,
  { day, evening, night }: DaytimeColors,
  dusk: number,
): Color {
  return dusk <= 1
    ? target.lerpColors(day, evening, dusk)
    : target.lerpColors(evening, night, Math.min(dusk, NIGHT) - 1);
}

/** The same for a number, like how bright something is. */
export const valueAt = (day: number, evening: number, night: number, dusk: number): number =>
  dusk <= 1
    ? MathUtils.lerp(day, evening, dusk)
    : MathUtils.lerp(evening, night, Math.min(dusk, NIGHT) - 1);

/** How much of the night has fallen, from 0 to 1; none of it before the evening is over. */
export const nightfall = (dusk: number): number => MathUtils.clamp(dusk - 1, 0, 1);
