import {
  BoxGeometry,
  Group,
  InstancedMesh,
  MathUtils,
  MeshBasicMaterial,
  Object3D,
  type BufferGeometry,
} from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { asHint } from '../../rendering/hints';

/** Somebody who sleeps, and from where their Zs rise. */
export interface Dreamer {
  readonly x: number;
  readonly y: number;
  readonly z: number;
  /** 1 for a grown-up; less for whoever snores more softly. */
  readonly size: number;
}

/** So many of them are shown at once, each with so many Zs in the air. */
const MOST = 24;
const EACH = 3;
/** One breath in and out, in seconds; a Z needs that many of them to vanish. */
export const BREATH = 3.4;
const RISE = { height: 0.8, sway: 0.13, aside: 0.32 } as const;
const SIZE = { from: 0.07, to: 0.2 } as const;
/** From farther away than this nobody can read them. */
const REACH = 46;

/** Rows of Zs that rise from whoever sleeps, in one draw. */
export class Slumber {
  readonly object = new Group();
  readonly #letters = new InstancedMesh(
    letter(),
    new MeshBasicMaterial({ color: '#FFF3CF' }),
    MOST * EACH,
  );
  readonly #pose = new Object3D();

  constructor() {
    this.object.name = 'slumber';
    this.#letters.frustumCulled = false;
    this.#letters.visible = false;
    this.object.add(this.#letters);
    asHint(this.object);
  }

  /** Shows them for a point in time, in seconds, turned to a camera that looks along `yaw`. */
  update(
    time: number,
    yaw: number,
    dreamers: readonly Dreamer[],
    around: { readonly x: number; readonly z: number },
  ): void {
    const pose = this.#pose;
    let count = 0;
    dreamers.forEach(({ x, y, z, size }, index) => {
      if (count + EACH > MOST * EACH || Math.hypot(x - around.x, z - around.z) > REACH) return;
      for (let each = 0; each < EACH; each += 1) {
        const life = (time / (BREATH * EACH) + each / EACH + index * 0.37) % 1;
        // To the side as they are seen, so that they never stand one behind the other.
        const aside = life * RISE.aside + Math.sin(life * 9 + index) * RISE.sway * life;
        pose.position.set(
          x + Math.cos(yaw) * aside * size,
          y + life * RISE.height * size,
          z - Math.sin(yaw) * aside * size,
        );
        pose.rotation.set(0, yaw, Math.sin(life * 7 + each) * 0.22);
        const shown =
          MathUtils.smoothstep(life, 0, 0.15) * (1 - MathUtils.smoothstep(life, 0.8, 1));
        pose.scale.setScalar(MathUtils.lerp(SIZE.from, SIZE.to, life) * size * shown);
        pose.updateMatrix();
        this.#letters.setMatrixAt(count, pose.matrix);
        count += 1;
      }
    });
    this.#letters.count = count;
    this.#letters.visible = count > 0;
    this.#letters.instanceMatrix.needsUpdate = true;
  }
}

/** A Z of three strokes, one unit high, that is read from either side of its plane from +Z. */
function letter(): BufferGeometry {
  const stroke = (width: number, x: number, y: number, turn = 0): BufferGeometry =>
    new BoxGeometry(width, 0.2, 0.09).rotateZ(turn).translate(x, y, 0);
  const strokes = [stroke(0.8, 0, 0.4), stroke(0.92, 0, 0, 0.82), stroke(0.8, 0, -0.4)];
  const merged = mergeGeometries(strokes);
  for (const each of strokes) each.dispose();
  return merged;
}
