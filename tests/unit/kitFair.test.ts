import { describe, expect, it } from 'vitest';
import {
  createPaperLantern,
  PAPER_DROP,
  PAPER_SHAPES,
} from '../../src/game/entities/Fair/paperLanternModels';
import { CollisionWorld } from '../../src/game/physics/CollisionWorld';
import { addBandHut, BAND_HUT } from '../../src/game/world/kit/bandHut';
import {
  addFairGate,
  addFairNotice,
  addLatticeFence,
  FAIR_GATE_POST,
} from '../../src/game/world/kit/fairGate';
import { addFairHut, HUT, HUT_DETAIL } from '../../src/game/world/kit/fairHut';
import { addFairMat, addLanternRack, FAIR_MAT } from '../../src/game/world/kit/fairMat';
import { addFairStall, FAIR_STALL, FAIR_STALL_WIDTH } from '../../src/game/world/kit/fairStalls';
import { BLOCKING, BOUNDS, build, largestLip, LIP, STANDABLE, type Built } from './kitChecks';

const RADIUS = 0.35;
const TALL = 1.6;
const NUMBERS = [1, 2, 3, 4, 5, 6, 7, 8] as const;
/** How far it sticks out of what blocks; what stands in the ground does not count. */
const lipOf = ({ solids, vertices }: Built): number =>
  largestLip({ solids, vertices: vertices.filter(({ y }) => y > 0) });
const hut = (number: number) =>
  build((world) => {
    addFairHut(world, { x: 0, z: 0, number });
  });

describe('a hut of bài chòi', () => {
  const huts = NUMBERS.map(hut);

  it('stands on its stilts, and nobody walks into it or up its ladder', () => {
    for (const { solids } of huts) {
      const world = new CollisionWorld(solids, BOUNDS);
      for (let x = -1.2; x <= 1.2; x += 0.2)
        for (let z = -1.6; z <= 1.2; z += 0.2) {
          const inside = Math.abs(x) < 0.9 && Math.abs(z) < 0.9;
          if (!inside) continue;
          expect(world.isCircleFree(x, z, 0.05, 0.1, TALL)).toBe(false);
          // Neither does anybody who jumps, from the ground or from the ladder.
          expect(world.isCircleFree(x, z, 0.05, STANDABLE, STANDABLE + TALL)).toBe(false);
        }
      expect(world.isCircleFree(0, -1.2, 0.05, 0.1, TALL)).toBe(false);
      expect(world.isCircleFree(0, -1.2, 0.05, STANDABLE, STANDABLE + TALL)).toBe(false);
      expect(world.isCircleFree(0, -1.75, RADIUS, 0.1, TALL)).toBe(true);
    }
  });

  it('keeps what one could bump into within what blocks', () => {
    for (const piece of huts) expect(lipOf(piece)).toBeLessThanOrEqual(LIP);
  });

  it('is somebody else’s work every time', () => {
    // Two of them may well be as high as each other, but then not as wide.
    const outlines = huts.map(({ bounds: { min, max } }) =>
      [max.y, min.x, max.x].map((edge) => edge.toFixed(2)).join(' '),
    );
    expect(new Set(outlines).size).toBe(NUMBERS.length);
    for (const { triangles, bounds } of huts) {
      expect(triangles).toBeLessThan(6500);
      expect(bounds.min.y).toBeGreaterThan(-0.4);
      expect(bounds.max.y).toBeLessThan(4.7);
    }
  });

  it('has the clapper, the cards and the flags where the game looks for them', () => {
    const { mo, cards, flagPost } = HUT_DETAIL;
    for (const { vertices } of huts) {
      const near = (x: number, y: number, z: number, reach: number): boolean =>
        vertices.some((at) => Math.hypot(at.x - x, at.y - y, at.z - z) < reach);
      expect(near(mo.x, mo.y, mo.z, mo.radius + 0.05)).toBe(true);
      expect(near(cards.x, cards.y, cards.z, 0.45)).toBe(true);
      // A post is only drawn at its ends: its top is above where the last flag goes in.
      const post = vertices.filter((at) => Math.hypot(at.x - flagPost.x, at.z - flagPost.z) < 0.12);
      expect(Math.max(...post.map(({ y }) => y))).toBeGreaterThan(Math.max(...flagPost.heights));
    }
    // All of it is within reach of who sits in the middle, and above the floor.
    expect(Math.hypot(mo.x, mo.z)).toBeLessThan(0.85);
    expect(Math.min(mo.y, cards.y, ...flagPost.heights)).toBeGreaterThan(HUT.floor);
  });
});

describe('chòi cái', () => {
  const piece = build((world) => {
    addBandHut(world, { x: 0, z: 0 });
  });
  const world = new CollisionWorld(piece.solids, BOUNDS);

  it('has a floor that one can get onto, with room for three between the posts', () => {
    expect(BAND_HUT.floor).toBeLessThan(STANDABLE);
    for (const x of [-0.95, 0, 0.95]) {
      expect(world.groundHeight(x, 0, 0.2, STANDABLE)).toBeCloseTo(BAND_HUT.floor);
      expect(world.isCircleFree(x, 0, 0.3, BAND_HUT.floor + 0.02, BAND_HUT.floor + TALL)).toBe(
        true,
      );
    }
    expect(piece.triangles).toBeLessThan(9000);
  });

  it('keeps what one could bump into within what blocks', () => {
    expect(lipOf(piece)).toBeLessThanOrEqual(LIP);
  });
});

describe('the gate, the fence and the board', () => {
  it('leaves the way through the gate free, two abreast', () => {
    const width = 2.8;
    const gate = build((world) => {
      addFairGate(world, { x: 0, z: 0, width, text: 'BÃI HỘI' });
    });
    const world = new CollisionWorld(gate.solids, BOUNDS);
    for (let x = -1; x <= 1; x += 0.1) expect(world.isCircleFree(x, 0, RADIUS, 0.05, 2)).toBe(true);
    for (const side of [-1, 1])
      expect(world.isCircleFree(side * (width / 2 + FAIR_GATE_POST / 2), 0, 0.05, 0.1, 1.5)).toBe(
        false,
      );
    expect(lipOf(gate)).toBeLessThanOrEqual(LIP);
  });

  it('are as solid as they look', () => {
    const fence = build((world) => {
      addLatticeFence(world, { x: 0, z: 0, length: 4 });
    });
    const board = build((world) => {
      addFairNotice(world, { x: 0, z: 0 });
    });
    for (const piece of [fence, board]) {
      expect(lipOf(piece)).toBeLessThanOrEqual(LIP);
    }
    expect(board.solids.every(({ maxY }) => maxY >= BLOCKING)).toBe(true);
    // One can jump over the fence.
    expect(Math.max(...fence.solids.map(({ maxY }) => maxY))).toBeLessThan(STANDABLE);
  });
});

describe('what is only there for the fair', () => {
  it('has stalls full of goods, with room behind them for who sells', () => {
    for (const goods of ['toys', 'sweets'] as const) {
      const stall = build((world) => {
        addFairStall(world, { x: 0, z: 0, goods });
      });
      const world = new CollisionWorld(stall.solids, BOUNDS);
      expect(world.isCircleFree(0, FAIR_STALL.seller, 0.3, 0.1, TALL)).toBe(true);
      expect(world.isCircleFree(0, FAIR_STALL.front, 0.3, 0.1, TALL)).toBe(true);
      expect(world.isCircleFree(0, 0, 0.1, 0.1, TALL)).toBe(false);
      expect(lipOf(stall)).toBeLessThanOrEqual(LIP);
      expect(stall.bounds.max.x - stall.bounds.min.x).toBeGreaterThan(FAIR_STALL_WIDTH - 0.1);
      expect(stall.triangles).toBeLessThan(11000);
    }
  });

  it('has a mat to walk over and a rack to walk round', () => {
    const mat = build((world) => {
      addFairMat(world, { x: 0, z: 0 });
    });
    const world = new CollisionWorld(mat.solids, BOUNDS);
    expect(world.isCircleFree(-0.8, 0.75, 0.3, FAIR_MAT.thick + 0.02, TALL)).toBe(true);
    const rack = build((built) => {
      addLanternRack(built, { x: 0, z: 0 });
    });
    expect(lipOf(rack)).toBeLessThanOrEqual(LIP);
  });

  it('has lanterns whose paper alone takes a colour, and simpler ones for afar', () => {
    for (const shape of PAPER_SHAPES) {
      const [near, far] = [true, false].map((isNear) => createPaperLantern(shape, isNear));
      if (!near || !far) throw new Error(shape);
      const [dye, spots] = [near.getAttribute('dye'), near.getAttribute('position')];
      const dyed = Array.from({ length: dye.count }, (_, index) => dye.getX(index));
      expect(new Set(dyed)).toEqual(new Set([0, 1]));
      expect(far.getAttribute('position').count).toBeLessThan(spots.count * 0.7);
      near.computeBoundingBox();
      const { min, max } = near.boundingBox ?? {};
      expect(max?.y).toBeLessThan(0.1);
      expect(min?.y).toBeLessThan(-PAPER_DROP);
      expect(min?.y).toBeGreaterThan(-1);
    }
  });
});
