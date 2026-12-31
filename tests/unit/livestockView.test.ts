import {
  InstancedMesh,
  PerspectiveCamera,
  Vector3,
  type BufferGeometry,
  type Object3D,
} from 'three';
import { afterAll, describe, expect, it } from 'vitest';
import type { Cage } from '../../src/data/livestock';
import type { Barnyard } from '../../src/game/entities/Livestock/Barnyard';
import { CAGE_INSIDE, cagedParts } from '../../src/game/entities/Livestock/cagedAnimals';
import { LivestockView } from '../../src/game/entities/Livestock/LivestockView';
import { StockBody } from '../../src/game/entities/Livestock/StockBody';
import { STOCK_MODELS } from '../../src/game/entities/Livestock/stockParts';
import { StockPoser } from '../../src/game/entities/Livestock/StockPoser';
import { DAY, FULL, lookOf, PLACE, raise, someone } from './livestock-yard';

const { bounds, door } = PLACE;
const middle = { x: (bounds.minX + bounds.maxX) / 2, z: (bounds.minZ + bounds.maxZ) / 2 };
const isInstanced = (object: Object3D): object is InstancedMesh => object instanceof InstancedMesh;
const triangles = ({ index, attributes }: BufferGeometry): number =>
  (index ? index.count : (attributes.position?.count ?? 0)) / 3;

const views: LivestockView[] = [];
afterAll(() => {
  for (const view of views) view.dispose();
});
function createView(): LivestockView {
  const view = new LivestockView();
  view.setOutlineDistance(24);
  views.push(view);
  return view;
}

/** Somebody looks at the middle of the yard from so far. */
function eyeFrom(far: number): PerspectiveCamera {
  const eye = new PerspectiveCamera(60, 1.6, 0.1, 200);
  eye.position.set(middle.x + far, far * 0.35, middle.z);
  eye.lookAt(middle.x, 0, middle.z);
  eye.updateMatrixWorld();
  return eye;
}

function look(view: LivestockView, yards: readonly Barnyard[], far: number, pictures = 12) {
  const eye = eyeFrom(far);
  for (let picture = 0; picture < pictures; picture += 1)
    view.update(yards, 0.5, picture / 60, eye);
  const drawn: InstancedMesh[] = [];
  view.object.traverseVisible((object) => {
    if (isInstanced(object) && object.count > 0) drawn.push(object);
  });
  const count = drawn.reduce((sum, mesh) => sum + triangles(mesh.geometry) * mesh.count, 0);
  return { drawn, count };
}

function fullYard(seed = 3): Barnyard {
  const { barn, run } = raise(seed);
  barn.show(lookOf(FULL));
  run(5, [someone(door.x, door.z)], DAY);
  return barn;
}

describe('LivestockView', () => {
  it('makes one new shape for a picture at most, and none for whom nobody keeps', () => {
    const view = createView();
    const yard = fullYard();
    const shapes = new Set(yard.critters.map(({ body }) => body.shape));
    const eye = eyeFrom(9);
    const made = [1, 2, 3].map((picture) => {
      view.update([yard], 0.5, picture, eye);
      return view.object.children.length;
    });
    // The eggs are there already.
    expect(made).toEqual([2, 3, 4]);
    look(view, [yard], 9);
    expect(view.object.children.length).toBe(shapes.size + 1);
  });

  it('draws a full yard with few calls and a modest number of triangles', () => {
    const view = createView();
    const yard = fullYard();
    const close = look(view, [yard], 7);
    expect(close.drawn.length).toBeLessThan(90);
    expect(close.count).toBeLessThan(45_000);
    // From afar there is no line round them, and from the other end of the village nothing at all.
    const far = look(view, [yard], 40);
    expect(far.drawn.length).toBeLessThan(close.drawn.length / 2);
    expect(look(view, [yard], 90).count).toBe(0);
  });

  it('has room for everybody in eight yards', () => {
    const view = createView();
    const yards = [1, 2, 3, 4, 5, 6, 7, 8].map((seed) => {
      const { barn, run } = raise(seed);
      barn.show(
        lookOf({
          ...{ chicken: FULL.chicken.map(() => ({ growth: 'grown' })) },
          ...{ duck: FULL.chicken.map(() => ({ growth: 'grown' })), pig: FULL.pig },
        }),
      );
      run(3, [someone(door.x, door.z)]);
      return barn;
    });
    const { drawn } = look(view, yards, 8, 20);
    const bodies = Math.max(...drawn.map((mesh) => mesh.count));
    expect(bodies).toBeGreaterThan(35);
    for (const mesh of drawn) expect(mesh.count).toBeLessThanOrEqual(mesh.instanceMatrix.count);
  });

  it('draws the pig that is out wherever it is, and only once', () => {
    const view = createView();
    const yard = fullYard();
    const count = (): number => look(view, [yard], 8).count;
    const before = count();
    yard.pig.breakOut(0, 'grown');
    yard.pig.step(1 / 60, []);
    expect(yard.pig.body).toBe(
      yard.critters.find(({ id, slot }) => id === 'pig' && slot === 0)?.body,
    );
    expect(Math.abs(count() - before)).toBeLessThan(before * 0.2);
    yard.pig.body.x += 100;
    const eye = eyeFrom(8);
    eye.position.x += 100;
    eye.updateMatrixWorld();
    view.update([yard], 1, 0, eye);
    let seen = 0;
    view.object.traverseVisible((object) => {
      if (isInstanced(object)) seen += object.count;
    });
    expect(seen).toBeGreaterThan(0);
  });
});

describe('a pig out of breath', () => {
  it.each(['shoat', 'pig'] as const)(
    'sits on its rump with its forefeet on the ground: %s',
    (shape) => {
      const body = new StockBody(shape, 0, 0, 0, 0);
      const poser = new StockPoser();
      const corner = new Vector3();
      /** The lowest spot of each of its parts, and of its head. */
      const lowest = (sit: number): Map<string, number> => {
        body.sit = sit;
        poser.trunk(body, new Vector3(), 0, 0.5);
        const found = new Map<string, number>();
        for (const part of STOCK_MODELS[shape].parts())
          part.joints.forEach((_, number) => {
            const turned = poser.part(part, number, body, 0.5);
            const { position } = part.geometry.attributes;
            let low = Infinity;
            for (let index = 0; index < (position?.count ?? 0); index += 1) {
              corner.set(
                position?.getX(index) ?? 0,
                position?.getY(index) ?? 0,
                position?.getZ(index) ?? 0,
              );
              low = Math.min(low, corner.applyMatrix4(turned).y);
            }
            found.set(`${part.role}${String(number)}`, low);
          });
        return found;
      };
      const [stands, sits] = [lowest(0), lowest(1)];
      for (const leg of ['leg0', 'leg1'])
        expect(Math.abs(sits.get(leg) ?? 1), leg).toBeLessThan(0.02);
      expect(sits.get('body0')).toBeLessThan((stands.get('body0') ?? 0) - 0.08);
      expect(sits.get('body0')).toBeGreaterThan(-0.06);
    },
  );
});

describe('those that sit in a cage', () => {
  it.each<Cage>([
    { id: 'chicken', grown: false, count: 5 },
    { id: 'chicken', grown: true, count: 2 },
    { id: 'duck', grown: false, count: 5 },
    { id: 'duck', grown: true, count: 2 },
    { id: 'pig', grown: false, count: 1 },
  ])('fit under its lid, and put no more than their heads out: %o', (cage) => {
    const parts = cagedParts(cage);
    const { radius, height } = CAGE_INSIDE;
    let [low, high, wide, inside, all, count] = [Infinity, -Infinity, 0, 0, 0, 0];
    for (const { geometry } of parts) {
      count += triangles(geometry);
      const { position } = geometry.attributes;
      for (let index = 0; index < (position?.count ?? 0); index += 1) {
        const [x, y, z] = [
          position?.getX(index) ?? 0,
          position?.getY(index),
          position?.getZ(index),
        ];
        const out = Math.hypot(x, z ?? 0);
        [low, high, wide] = [Math.min(low, y ?? 0), Math.max(high, y ?? 0), Math.max(wide, out)];
        all += 1;
        if (out < radius + 0.02) inside += 1;
      }
      geometry.dispose();
    }
    expect(low).toBeGreaterThan(-0.03);
    expect(high).toBeLessThan(height + 0.08);
    expect(wide).toBeLessThan(radius + 0.16);
    // A head has more corners to it than all the rest.
    expect(inside / all).toBeGreaterThan(0.6);
    expect(count).toBeLessThan(6000);
  });
});
