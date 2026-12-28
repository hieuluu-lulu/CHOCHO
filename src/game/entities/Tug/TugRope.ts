import {
  BufferGeometry,
  CylinderGeometry,
  Float32BufferAttribute,
  Group,
  MathUtils,
  Mesh,
  MeshBasicMaterial,
  MeshToonMaterial,
  PlaneGeometry,
  type DataTexture,
} from 'three';
import { TUG_RULES } from '../../../../shared/tugOfWar';
import { mergeColoredParts } from '../../../utils/mergeColoredParts';
import type { Spot } from '../../navigation/Spot';

/** The rope from its middle to either end, how thick it is, and how finely it bends. */
const ROPE = { half: 5.5, radius: 0.034, steps: 64, sides: 6 } as const;
/** So high it is held, before the chest of a child; and so high the end hangs over the ground. */
const HELD = 0.66;
const LIES = 0.035;
/** Beyond the last pair of hands it falls to the ground within so much. */
const FALLS = 0.75;
const { cos, sin, PI } = Math;
/** Two strands, light and dark, that wind round each other. */
const STRANDS = [
  [0.86, 0.68, 0.42],
  [0.66, 0.47, 0.26],
] as const;

/**
 * The rope of kéo co with its red cloth, and the lines on the ground that say who has won. Its
 * vertices are moved, not made anew.
 */
export class TugRope {
  readonly object = new Group();
  readonly #rope: Mesh<BufferGeometry, MeshToonMaterial>;
  readonly #cloth: Mesh;
  readonly #ring: Float32Array;

  constructor(middle: Spot, floor: number, tones: DataTexture) {
    this.object.name = 'tug-rope';
    this.object.position.set(middle.x, floor, middle.z);
    const { steps, sides, radius } = ROPE;
    const count = (steps + 1) * sides;
    const geometry = new BufferGeometry();
    const colors = new Float32Array(count * 3);
    const normals = new Float32Array(count * 3);
    const index: number[] = [];
    this.#ring = new Float32Array(sides * 2);
    for (let side = 0; side < sides; side += 1) {
      const angle = (side / sides) * PI * 2;
      this.#ring[side * 2] = cos(angle) * radius;
      this.#ring[side * 2 + 1] = sin(angle) * radius;
    }
    for (let step = 0; step <= steps; step += 1)
      for (let side = 0; side < sides; side += 1) {
        const at = step * sides + side;
        const strand = STRANDS[(step + side) % 3 === 0 ? 1 : 0];
        colors.set(strand, at * 3);
        const angle = (side / sides) * PI * 2;
        normals.set([0, cos(angle), sin(angle)], at * 3);
        if (step === steps) continue;
        const next = step * sides + ((side + 1) % sides);
        index.push(at, next, at + sides, next, next + sides, at + sides);
      }
    geometry.setIndex(index);
    geometry.setAttribute('position', new Float32BufferAttribute(new Float32Array(count * 3), 3));
    geometry.setAttribute('normal', new Float32BufferAttribute(normals, 3));
    geometry.setAttribute('color', new Float32BufferAttribute(colors, 3));
    this.#rope = new Mesh(
      geometry,
      new MeshToonMaterial({ vertexColors: true, gradientMap: tones }),
    );
    this.#rope.castShadow = true;
    this.#rope.frustumCulled = false;
    this.#cloth = new Mesh(
      mergeColoredParts([
        { geometry: new CylinderGeometry(0.062, 0.062, 0.1, 10).rotateZ(PI / 2), color: '#D3262C' },
        {
          geometry: new CylinderGeometry(0.03, 0.1, 0.3, 4, 1).scale(0.5, 1, 1),
          color: '#E5383B',
          y: -0.18,
        },
      ]),
      new MeshToonMaterial({ vertexColors: true, gradientMap: tones }),
    );
    this.#cloth.castShadow = true;
    this.object.add(this.#rope, this.#cloth, lines());
  }

  /**
   * `shift` is where its middle is, `raise` from 0, on the ground, to 1, in everybody's hands, and
   * `reach` how far from the middle the last hands are. The harder they pull the straighter it is.
   */
  update(shift: number, raise: number, reach: number, strain: number, time: number): void {
    const { half, steps, sides } = ROPE;
    const position = this.#rope.geometry.getAttribute('position');
    const quiver = strain * 0.006;
    for (let step = 0; step <= steps; step += 1) {
      const x = (step / steps) * half * 2 - half;
      const y = this.#heightAt(x, raise, reach, strain) + sin(time * 47 + x * 5) * quiver;
      // On the ground it lies in easy curves.
      const z = sin(x * 1.35) * 0.09 * (1 - raise);
      for (let side = 0; side < sides; side += 1) {
        const at = step * sides + side;
        const [up = 0, aside = 0] = [this.#ring[side * 2], this.#ring[side * 2 + 1]];
        position.setXYZ(at, x + shift, y + up, z + aside);
      }
    }
    position.needsUpdate = true;
    this.#cloth.position.set(shift, this.#heightAt(0, raise, reach, strain), 0);
    // It hangs from the rope, and lies flat beside it.
    this.#cloth.rotation.x = sin(time * 3) * 0.12 * raise + (1 - raise) * 1.35;
  }

  #heightAt(x: number, raise: number, reach: number, strain: number): number {
    const out = Math.abs(x);
    const held = 1 - MathUtils.smoothstep(out, reach, reach + FALLS);
    // Between the two sides it sags.
    const sag = Math.max(1 - (out / 1.1) ** 2, 0) * (1 - strain) * 0.09;
    return LIES + (HELD - LIES - sag) * held * raise;
  }
}

/** Chalk on the ground: one line in the middle, and one on either side for whoever has won. */
function lines(): Mesh {
  const line = (x: number, wide: number, color: string) => ({
    geometry: new PlaneGeometry(wide, 2.1).rotateX(-PI / 2),
    ...{ color, x, y: 0.014 },
  });
  const mesh = new Mesh(
    mergeColoredParts([
      line(0, 0.09, '#FFFFFF'),
      line(-TUG_RULES.win, 0.07, '#F4D9C8'),
      line(TUG_RULES.win, 0.07, '#F4D9C8'),
    ]),
    new MeshBasicMaterial({
      vertexColors: true,
      ...{ transparent: true, opacity: 0.72, depthWrite: false },
      ...{ polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 },
    }),
  );
  mesh.name = 'tug-lines';
  return mesh;
}
