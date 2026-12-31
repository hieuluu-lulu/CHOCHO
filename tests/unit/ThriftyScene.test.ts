import { Bone, Group, Matrix4, Object3D, Scene, Skeleton, SkinnedMesh } from 'three';
import { describe, expect, it, vi } from 'vitest';
import { ThriftyScene } from '../../src/game/rendering/ThriftyScene';
import { createRandom } from '../../src/utils/createRandom';

/** Three levels of things, one of them with bones; the same ones for the same scene. */
function fill(scene: Scene): Object3D[] {
  const all: Object3D[] = [];
  const add = (parent: Object3D, object: Object3D): Object3D => {
    parent.add(object);
    all.push(object);
    return object;
  };
  for (let house = 0; house < 6; house += 1) {
    const group = add(scene, new Group());
    for (let person = 0; person < 4; person += 1) {
      const root = add(group, new Group());
      const [body, arm] = [new Bone(), new Bone()];
      add(root, body);
      add(body, arm);
      const mesh = new SkinnedMesh();
      add(root, mesh);
      mesh.bind(new Skeleton([body, arm]), new Matrix4());
    }
  }
  return all;
}

const isShown = (object: Object3D | null): boolean =>
  object === null || (object.visible && isShown(object.parent));

describe('ThriftyScene', () => {
  it('has everything that is shown where any other scene has it, whatever comes and goes', () => {
    const [scene, plain] = [new ThriftyScene(), new Scene()];
    const [mine, others] = [fill(scene), fill(plain)];
    const random = createRandom(5);
    for (let frame = 0; frame < 200; frame += 1) {
      for (let change = 0; change < 12; change += 1) {
        const index = Math.floor(random() * mine.length);
        const [x, turn, shown] = [random() * 9, random() * 3, random() < 0.5];
        for (const object of [mine[index], others[index]]) {
          object?.position.set(x, 1, -x);
          object?.rotation.set(0, turn, 0);
          if (object && change < 4) object.visible = shown;
        }
      }
      scene.updateMatrixWorld();
      plain.updateMatrixWorld();
      mine.forEach((object, index) => {
        const other = others[index];
        if (!other || !isShown(object)) return;
        expect(object.matrixWorld.elements).toEqual(other.matrixWorld.elements);
        if (object instanceof SkinnedMesh && other instanceof SkinnedMesh)
          expect(object.bindMatrixInverse.elements).toEqual(other.bindMatrixInverse.elements);
      });
    }
  });

  it('places what disappears once more, and then leaves it alone', () => {
    const scene = new ThriftyScene();
    const [house, hand] = [new Group(), new Object3D()];
    scene.add(house.add(hand));
    scene.updateMatrixWorld();

    // Whoever disappears shrinks to nothing, and so does what they hold.
    house.visible = false;
    hand.scale.setScalar(0);
    scene.updateMatrixWorld();
    expect(hand.matrixWorld.elements[0]).toBe(0);

    const works = vi.spyOn(hand, 'updateMatrix');
    for (let frame = 0; frame < 5; frame += 1) scene.updateMatrixWorld();
    expect(works).not.toHaveBeenCalled();

    // Whoever asks where it is all the same is told.
    hand.scale.setScalar(1);
    house.position.x = 4;
    expect(hand.localToWorld(hand.position.clone()).x).toBe(4);
  });
});
