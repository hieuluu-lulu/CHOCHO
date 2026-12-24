import { CylinderGeometry } from 'three';
import { PALETTE } from '../../../data/palette';
import type { Offset, WorldBuilder } from '../WorldBuilder';
import { addBoat } from './riverside';
import { tube } from './shapes';
import { HEAPS, lump, type VendorGoods } from './streetLife';

/**
 * Ghe hàng: a boat of the floating market, heaped with what it sells, its bow towards -Z. On the
 * pole at its bow hangs one of everything there is on board, so that it can be read from afar.
 */
export function addMarketBoat(
  world: WorldBuilder,
  {
    goods,
    length = 4.8,
    ...origin
  }: Offset & { readonly goods: VendorGoods; readonly length?: number },
): void {
  addBoat(world, { ...origin, length, beam: 0.78 });
  world.place(origin, (prop) => {
    const heap = HEAPS[goods];
    for (const [index, z] of [-0.27, -0.12, 0.04].entries()) {
      const [color, size] = heap[index % heap.length] ?? [PALETTE.leafGreen, 0.1];
      const at = z * length;
      prop.shape(lump(0.5, 0.26, 0.3), color, { y: 0.24, z: at });
      for (let piece = 0; piece < 9; piece += 1) {
        const angle = piece * 2.4;
        const reach = 0.1 + (piece % 3) * 0.13;
        prop.shape(lump(size), color, {
          x: Math.cos(angle) * reach * 1.4,
          y: 0.5 - reach * 0.5,
          z: at + Math.sin(angle) * reach * 0.8,
        });
      }
    }
    const bow = -length * 0.4;
    prop.shape(tube([0.2, 0.2, bow], [0.32, 3.3, bow - 0.3], 0.035, 5, 0.02), PALETTE.bambooOld);
    heap.forEach(([color, size], index) => {
      const y = 3 - index * 0.42;
      const x = 0.31 - index * 0.016;
      const z = bow - 0.27 + index * 0.04;
      prop.shape(tube([x, y + 0.1, z], [x + 0.12, y - 0.1, z], 0.006, 3), PALETTE.wallWhite);
      prop.shape(lump(size * 1.35), color, { x: x + 0.13, y: y - 0.18, z });
    });
    // A roof of matting over the stern, where they live.
    prop.shape(
      new CylinderGeometry(0.72, 0.72, 1.3, 9, 1, true, -Math.PI / 2, Math.PI)
        .rotateX(-Math.PI / 2)
        .scale(1, 0.95, 1),
      PALETTE.strawShade,
      { y: 0.36, z: length * 0.24 },
    );
    prop.shape(
      new CylinderGeometry(0.7, 0.7, 1.3, 9, 1, true, -Math.PI / 2, Math.PI)
        .rotateX(-Math.PI / 2)
        .scale(-1, 0.95, 1),
      PALETTE.woodDark,
      { y: 0.36, z: length * 0.24 },
    );
  });
}
