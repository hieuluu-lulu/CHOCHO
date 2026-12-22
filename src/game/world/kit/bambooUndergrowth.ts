import { PALETTE } from '../../../data/palette';
import type { PropBuilder } from '../WorldBuilder';
import { Facets } from './facets';
import type { Point } from './shapes';

/** The skirt changes height and ridge line about this often. */
const STATION = 0.6;
const TONES = [PALETTE.deepFoliage, PALETTE.moss] as const;

/**
 * The tangle at the foot of a bamboo hedge: a ridge of dark growth, 0.5 to 0.9 m high, that fills
 * the hedge's thickness from face to face so the foot reads as impenetrable. The hedge is centred
 * on the prop's origin and runs along X or, without `alongX`, along Z.
 */
export function addUndergrowth(
  prop: PropBuilder,
  random: () => number,
  length: number,
  thickness: number,
  alongX: boolean,
): void {
  const half = thickness / 2;
  const spot = (along: number, y: number, across: number): Point =>
    alongX ? [along, y, across] : [across, y, along];
  const bays = Math.max(Math.round(length / STATION), 1);
  const sections = Array.from({ length: bays + 1 }, (_, index): Point[] => {
    const along = -length / 2 + (index / bays) * length;
    const top = 0.5 + random() * 0.4;
    const ridge = (random() - 0.5) * thickness * 0.4;
    return [
      spot(along, 0, -half),
      spot(along, top * (0.5 + random() * 0.2), -half),
      spot(along, top, ridge),
      spot(along, top * (0.5 + random() * 0.2), half),
      spot(along, 0, half),
    ];
  });

  const tones = TONES.map(() => new Facets());
  for (let bay = 0; bay < bays; bay += 1) {
    // Mostly dark, with a mossy stretch here and there.
    const [near, far, tone] = [sections[bay], sections[bay + 1], tones[random() < 0.65 ? 0 : 1]];
    if (!near || !far || !tone) continue;
    const inside = spot(-length / 2 + ((bay + 0.5) / bays) * length, 0.1, 0);
    tone.band(near, far, inside, false);
    for (const end of [bay === 0 ? near : undefined, bay === bays - 1 ? far : undefined]) {
      const [corner, ...rest] = end ?? [];
      if (corner) tone.fan(corner, rest, inside, false);
    }
  }
  tones.forEach((tone, index) => {
    if (!tone.isEmpty) prop.shape(tone.build(), TONES[index] ?? TONES[0]);
  });
}
