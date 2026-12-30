import { PALETTE } from '../../../data/palette';
import type { Offset, PropBuilder } from '../WorldBuilder';
import { tube, turned } from './shapes';

/** The middle of the flame is so high above whatever the lamp stands on. */
const FLAME = 0.2;
const CHIMNEY = 0.05;

/**
 * Đèn dầu: a paraffin lamp with a foot of brass and a glass chimney. At night it burns, and throws a
 * circle of light on the ground, which lies `drop` below it.
 */
export function addOilLamp(
  prop: PropBuilder,
  { x = 0, y = 0, z = 0 }: Offset,
  { drop = y, reach = 2.2 }: { readonly drop?: number; readonly reach?: number } = {},
): void {
  const at = { x, y, z };
  prop.shape(
    turned(
      [
        [0.085, 0],
        [0.085, 0.015],
        [0.03, 0.03],
        [0.03, 0.05],
        [0.075, 0.075],
        [0.075, 0.11],
        [0.03, 0.125],
        [0, 0.125],
      ],
      12,
    ),
    '#C8963E',
    at,
  );
  prop.shape(
    turned(
      [
        [0.034, 0.125],
        [CHIMNEY, 0.165],
        [CHIMNEY, 0.21],
        [0.026, 0.27],
        [0.024, 0.36],
      ],
      10,
    ),
    '#E6EFE6',
    at,
  );
  prop.box(PALETTE.woodDark, 0.02, 0.02, 0.05, { x: x + 0.045, y: y + 0.128, z });
  for (let side = 0; side < 4; side += 1) {
    const yaw = (side * Math.PI) / 2;
    prop.pane(0.05, 0.085, {
      ...{ x: x - Math.sin(yaw) * (CHIMNEY + 0.004), z: z - Math.cos(yaw) * (CHIMNEY + 0.004) },
      ...{ y: y + FLAME - 0.045, yaw },
    });
  }
  prop.glow({ x, y: y + FLAME, z });
  prop.pool(reach, { x, y: y - drop, z });
}

/**
 * Đèn bão: a storm lamp that hangs from the rafters by its handle, its flame at the origin. It lights
 * a floor that lies `drop` below it.
 */
export function addStormLamp(
  prop: PropBuilder,
  { x = 0, y = 0, z = 0 }: Offset,
  { drop, reach }: { readonly drop: number; readonly reach: number },
): void {
  const at = { x, y, z };
  const ENAMEL = '#2F6F68';
  prop.cylinder(ENAMEL, 0.075, 0.05, { ...at, y: y - 0.12, topRadius: 0.055, sides: 10 });
  prop.shape(
    turned(
      [
        [0.03, -0.07],
        [0.052, -0.02],
        [0.052, 0.02],
        [0.032, 0.07],
      ],
      10,
    ),
    '#E6EFE6',
    at,
  );
  prop.cylinder(ENAMEL, 0.058, 0.045, { ...at, y: y + 0.07, topRadius: 0.024, sides: 10 });
  for (const side of [-1, 1]) {
    const out = x + side * 0.072;
    prop.shape(tube([out, y - 0.08, z], [out, y + 0.09, z], 0.006, 4), ENAMEL);
    prop.shape(tube([out, y + 0.09, z], [x, y + 0.24, z], 0.004, 3), PALETTE.gateCharcoal);
  }
  prop.shape(tube([x, y + 0.24, z], [x, y + 0.74, z], 0.004, 3), PALETTE.woodDark);
  for (let side = 0; side < 4; side += 1) {
    const yaw = (side * Math.PI) / 2;
    prop.pane(0.05, 0.08, {
      ...{ x: x - Math.sin(yaw) * 0.056, z: z - Math.cos(yaw) * 0.056, y: y - 0.04, yaw },
    });
  }
  prop.glow(at);
  prop.pool(reach, { ...at, y: y - drop });
}
