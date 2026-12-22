import { PALETTE } from '../../../data/palette';
import type { UvRect } from '../../assets/signAtlas';
import { addGate, GATE_PILLAR } from '../kit/gates';
import { addHouse, type HouseOptions } from '../kit/houses';
import { addFence, addWall } from '../kit/walls';
import type { Offset, Placer, PropBuilder } from '../WorldBuilder';

const FENCE = 0.22;

/** A house behind a fenced front yard. The origin is the middle of the street front, facing -Z. */
export interface HouseLot extends Offset {
  readonly frontage: number;
  readonly depth: number;
  /** Depth of the front yard. */
  readonly yard: number;
  readonly house: Pick<
    HouseOptions,
    'floors' | 'wall' | 'roof' | 'balcony' | 'sides' | 'tank' | 'laundry' | 'shutters'
  > & {
    /** Narrower than the lot leaves a side garden; `offset` then shifts the house along X. */
    readonly width?: number;
    readonly offset?: number;
  };
  /** A solid wall, or railings the yard can be seen through. */
  readonly fence: 'wall' | 'railing';
  /** Paint of gate and railings. */
  readonly paint: string;
  readonly gate: {
    /** Position of the gate along the front. */
    readonly at: number;
    readonly width: number;
    readonly state: 'open' | 'closed';
    readonly style: 'spears' | 'sunburst';
  };
  /**
   * Fences along the sides of the lot, as lengths from the street. Neighbours share a fence, so
   * only one of them lists it. Left is local -X.
   */
  readonly sideFences?: { readonly left?: number; readonly right?: number };
  /** Tint of the yard's floor tiles. */
  readonly floor?: string;
  readonly plate?: UvRect;
  readonly warning?: UvRect;
  /** Puts things into the yard, in the lot's coordinates. */
  readonly furnish?: (yard: PropBuilder) => void;
}

export function addHouseLot(scope: Placer, lot: HouseLot): void {
  const { frontage, depth, yard, house, gate } = lot;
  const half = frontage / 2;
  const run = lot.fence === 'railing' ? addFence : addWall;
  scope.place(lot, (prop) => {
    prop.box(lot.floor ?? PALETTE.yardTile, frontage, 0.03, yard, { z: yard / 2 }, 'tiles');

    // Front fence on either side of the gate.
    const gateHalf = gate.width / 2 + GATE_PILLAR;
    const paint = { paint: lot.paint, wall: house.wall, color: house.wall };
    for (const [from, to] of [
      [-half, gate.at - gateHalf],
      [gate.at + gateHalf, half],
    ] as const) {
      if (to - from < 0.05) continue;
      run(prop, { x: (from + to) / 2, z: FENCE / 2, sizeX: to - from, sizeZ: FENCE, ...paint });
    }
    addGate(prop, {
      x: gate.at,
      z: FENCE / 2,
      width: gate.width,
      state: gate.state,
      style: gate.style,
      paint: lot.paint,
      wall: house.wall,
      plate: lot.plate,
      warning: lot.warning,
    });

    for (const [side, length] of [
      [-1, lot.sideFences?.left],
      [1, lot.sideFences?.right],
    ] as const) {
      if (!length) continue;
      const sizeZ = length - FENCE;
      const x = side * (half - FENCE / 2);
      run(prop, { x, z: FENCE + sizeZ / 2, sizeX: FENCE, sizeZ, ...paint });
    }

    addHouse(prop, {
      ...house,
      width: house.width ?? frontage,
      depth: depth - yard,
      x: house.offset ?? 0,
      z: yard + (depth - yard) / 2,
      solid: true,
      ...(lot.plate ? { plate: lot.plate } : {}),
    });
    lot.furnish?.(prop);
  });
}

/** One house of a terrace: `HouseOptions` without the placement, which the row works out. */
export type RowHouse = Omit<HouseOptions, keyof Offset | 'depth' | 'solid'>;

/**
 * Terraced houses standing directly on the street, side by side along local +X from the origin.
 * Their fronts face -Z.
 */
export function addRow(
  scope: Placer,
  origin: Offset,
  houses: readonly RowHouse[],
  { depth = 9, solid = true }: { depth?: number; solid?: boolean } = {},
): void {
  scope.place(origin, (prop) => {
    let cursor = 0;
    for (const house of houses) {
      const placed = { depth, solid, distant: !solid, x: cursor + house.width / 2, z: depth / 2 };
      addHouse(prop, { ...house, ...placed });
      cursor += house.width;
    }
  });
}
