import { PerspectiveCamera } from 'three';
import { describe, expect, it } from 'vitest';
import type { FolkGroup } from '../../src/data/folk';
import { FolkView } from '../../src/game/entities/Folk/FolkView';
import { CollisionWorld } from '../../src/game/physics/CollisionWorld';
import { FLAT_TERRAIN, type Terrain } from '../../src/game/physics/Terrain';
import { FolkSystem } from '../../src/game/systems/FolkSystem';
import { AT_ONCE } from '../../src/utils/Works';

const HILL = 9;
const BOUNDS = { minX: -60, maxX: 60, minZ: -60, maxZ: 60 };
const PICKERS: FolkGroup = {
  id: 'pickers',
  people: [-1, 0, 1].map((x, index) => ({
    ...{ task: 'pick', x: x * 2, z: 0, yaw: 0, seed: 40 + index, hat: 'leaf' },
  })),
};

/** Three who pick tea, so high up. */
function pickersAt(height: number) {
  const terrain: Terrain = { ...FLAT_TERRAIN, heightAt: () => height };
  const folk = new FolkSystem(new CollisionWorld([], BOUNDS, terrain), [PICKERS]);
  const view = new FolkView(folk, null, AT_ONCE, { x: 0, z: 0 });
  const camera = new PerspectiveCamera(50, 16 / 9, 0.1, 200);
  /** Whether they are drawn for a camera so far away, at the height of their heads or above it. */
  const isDrawn = (away: number, up: number, lookX: number, lookUp: number): boolean => {
    camera.position.set(0, height + up, away);
    camera.lookAt(lookX, height + lookUp, 0);
    view.update(1, 1, camera);
    return view.object.getObjectByName('folk-pickers')?.visible === true;
  };
  return { folk, isDrawn };
}

describe('what is drawn of a crowd', () => {
  it.each([0, HILL])(
    'shows a group from all around as long as it is in view, %s m up',
    (height) => {
      const { folk, isDrawn } = pickersAt(height);
      expect(folk.groups[0]?.people.every(({ y }) => Math.abs(y - height) < 0.01)).toBe(true);
      for (const away of [5, 14, 40])
        for (const up of [1, 2.4])
          for (const share of [-0.2, 0, 0.3])
            expect(isDrawn(away, up, share * away, 1 + share * away)).toBe(true);
      // Whoever looks the other way does not have them drawn.
      expect(isDrawn(14, 2, 200, 1)).toBe(false);
      expect(isDrawn(14, 2, 0, 60)).toBe(false);
    },
  );
});
