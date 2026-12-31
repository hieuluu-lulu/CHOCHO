import { Vector3 } from 'three';
import { PALETTE } from '../../../data/palette';
import { CELLS } from '../foliage/atlas';
import { Leaves } from '../foliage/Leaves';
import type { PropBuilder } from '../WorldBuilder';
import { Facets } from './facets';
import type { Point } from './shapes';

/** The skirt changes height and ridge line about this often. */
const STATION = 0.6;
/** The dark ridge keeps this far inside the faces, and the leaves stand about this close. */
const HEART = 0.8;
const SPACING = 0.36;
/** At its ends it stays so far behind them. */
const END = 0.04;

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
  const deep = half * HEART;
  const spot = (along: number, y: number, across: number): Point =>
    alongX ? [along, y, across] : [across, y, along];
  const bays = Math.max(Math.round(length / STATION), 1);
  const sections = Array.from({ length: bays + 1 }, (_, index): Point[] => {
    const along = (index / bays - 0.5) * (length - END * 2);
    const top = 0.5 + random() * 0.4;
    const ridge = (random() - 0.5) * thickness * 0.4;
    return [
      spot(along, 0, -deep),
      spot(along, top * (0.4 + random() * 0.2), -deep),
      spot(along, top, ridge),
      spot(along, top * (0.4 + random() * 0.2), deep),
      spot(along, 0, deep),
    ];
  });

  const heart = new Facets();
  for (let bay = 0; bay < bays; bay += 1) {
    const [near, far] = [sections[bay], sections[bay + 1]];
    if (!near || !far) continue;
    const inside = spot(-length / 2 + ((bay + 0.5) / bays) * length, 0.1, 0);
    heart.band(near, far, inside, false);
    for (const end of [bay === 0 ? near : undefined, bay === bays - 1 ? far : undefined]) {
      const [corner, ...rest] = end ?? [];
      if (corner) heart.fan(corner, rest, inside, false);
    }
  }
  // Leaves stand out all along both faces, so that the ridge itself is only seen between them.
  const leaves = new Leaves();
  const cards = Math.max(Math.round(length / SPACING), 1);
  for (const face of [-1, 1]) {
    for (let card = 0; card < cards; card += 1) {
      const along = Math.min(
        Math.max(((card + random()) / cards - 0.5) * length, 0.36 - length / 2),
        length / 2 - 0.36,
      );
      const tall = 0.3 + random() * 0.17;
      const [x, , z] = spot(0, 0, face);
      leaves.card(
        CELLS.hedge,
        new Vector3(...spot(along, tall, face * half * 0.94)),
        new Vector3(...spot(0.36, 0, 0)),
        new Vector3(0, tall, 0),
        new Vector3(x * 0.7, 0.7, z * 0.7).normalize(),
        { shade: 1.1 + random() * 0.35, warm: random() * 0.12 },
        { shade: 0.55 },
      );
    }
  }
  // And at both ends, where one can walk round it.
  const wide = Math.min(0.36, half);
  const across = Math.max(Math.round(thickness / SPACING), 1);
  for (const end of [-1, 1]) {
    for (let card = 0; card < across; card += 1) {
      const tall = 0.32 + random() * 0.15;
      const beside = (((card + 0.5) / across) * 2 - 1) * (half - wide);
      const [x, , z] = spot(end, 0, 0);
      leaves.card(
        CELLS.hedge,
        new Vector3(...spot((end * length) / 2, tall, beside)),
        new Vector3(...spot(0, 0, wide)),
        new Vector3(0, tall, 0),
        new Vector3(x * 0.7, 0.7, z * 0.7).normalize(),
        { shade: 1.1 + random() * 0.35, warm: random() * 0.12 },
        { shade: 0.55 },
      );
    }
  }
  prop.sheet(leaves.build(), PALETTE.moss);
  prop.shape(heart.build(), PALETTE.hedgeHeart);
}
