import { Box3, BoxGeometry, Mesh, Vector3, type BufferGeometry } from 'three';
import { describe, expect, it, vi } from 'vitest';
import { WorldBuilder } from '../../src/game/world/WorldBuilder';
import { atOnce, Later, Works } from '../../src/utils/Works';
import { createFakeMaterials } from './fakeAssets';

const SIGHT = 100;
const SHADE = 40;
const opening = new Vector3(0, 1, 0);

/** A house that stands so many meters away from where the game begins. */
function houseAt(x: number) {
  const works = new Works();
  const builder = new WorldBuilder();
  const carve = vi.fn((): BufferGeometry => new BoxGeometry(1, 2, 1));
  builder.place({ x, yaw: 0.6 }, (prop) =>
    prop.box('#ffffff', 6, 3, 6).shape(new Later(carve), '#dddddd', { y: 4 }),
  );
  const stretch = builder.raise('house', createFakeMaterials(), {
    castShadow: true,
    works,
    opening,
    sight: SIGHT,
  });
  const drawn = (): Mesh[] =>
    stretch.object.children.filter((child): child is Mesh => child instanceof Mesh);
  return { stretch, works, carve, drawn };
}

describe('a stretch of the world', () => {
  it('is baked at once where the game begins', () => {
    const { stretch, drawn, works } = houseAt(60);
    expect(drawn().length).toBeGreaterThan(0);
    stretch.show(opening, SIGHT, SHADE);
    expect(stretch.object.visible).toBe(true);
    expect([...works.leftovers()]).toEqual([]);
  });

  it('is not baked before somebody comes near enough to see it', () => {
    const { stretch, drawn, carve } = houseAt(300);
    stretch.show(opening, SIGHT, SHADE);
    expect(stretch.object.visible).toBe(false);
    expect(drawn()).toEqual([]);
    expect(carve).not.toHaveBeenCalled();

    // It is there in the very picture in which it comes into sight.
    stretch.show(new Vector3(215, 1, 0), SIGHT, SHADE);
    expect(stretch.object.visible).toBe(true);
    expect(drawn().length).toBeGreaterThan(0);
    expect(carve).toHaveBeenCalledOnce();
    stretch.show(opening, SIGHT, SHADE);
    expect(stretch.object.visible).toBe(false);
  });

  it('is baked when there is time, without coming into sight by that', () => {
    const { stretch, works, drawn, carve } = houseAt(300);
    stretch.show(opening, SIGHT, SHADE);
    atOnce(works.leftovers());
    expect(carve).toHaveBeenCalledOnce();
    expect(drawn().length).toBeGreaterThan(0);
    expect(stretch.object.visible).toBe(false);
    stretch.show(opening, SIGHT, SHADE);
    expect(stretch.object.visible).toBe(false);
    stretch.show(new Vector3(250, 1, 0), SIGHT, SHADE);
    expect(stretch.object.visible).toBe(true);
  });

  it('never comes into sight later than it would have if it had been baked', () => {
    // Whoever walks up to it a step at a time sees it from the same spot on.
    const first = (baked: boolean): number => {
      const { stretch, works } = houseAt(300);
      if (baked) atOnce(works.leftovers());
      for (let x = 0; x < 300; x += 0.5) {
        stretch.show(new Vector3(x, 1, 0), SIGHT, SHADE);
        if (stretch.object.visible) return x;
      }
      return Infinity;
    };
    expect(first(false)).toBe(first(true));
    expect(first(true)).toBeLessThan(300);
  });

  it('casts its shadow only from close by', () => {
    const { stretch, drawn } = houseAt(60);
    const standIn = drawn().find(({ layers }) => !layers.isEnabled(0));
    stretch.show(opening, SIGHT, SHADE);
    expect(standIn?.visible).toBe(false);
    stretch.show(new Vector3(40, 1, 0), SIGHT, SHADE);
    expect(standIn?.visible).toBe(true);
    expect(new Box3().setFromObject(stretch.object).max.x).toBeGreaterThan(60);
  });
});
