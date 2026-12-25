import { BufferGeometry, Color, Float32BufferAttribute, Group, Mesh, type IUniform } from 'three';
import { chance } from '../../../utils/chance';
import { createBushMaterial } from '../foliage/bushMaterial';
import type { RiceUniforms } from '../paddy/riceShader';
import { BUSH_OUTLINE, type TeaBush } from './teaBushes';
import type { TeaRows } from './teaRows';

/** The bushes of a hill are cut into so many wedges, each a mesh, so that few are out of sight. */
const WEDGES = { large: 8, small: 2, from: 9 } as const;
/** How many sides a bush has; none of them is as long as the next. */
const SIDES = 7;
const UNEVEN = { out: 0.2, up: 0.14, turn: 0.3 } as const;
/** Tea from its top down to the ground: pale where it is young, dark underneath, then the wood. */
const LEAF = ['#8FBB3C', '#79A936', '#4F862C', '#28521F', '#3A2A1A'].map(
  (color) => new Color(color),
);
const YOUNG = new Color('#B4D24C');

/** Collects bushes into one geometry. */
class Hedges {
  readonly #positions: number[] = [];
  readonly #normals: number[] = [];
  readonly #colors: number[] = [];
  readonly #index: number[] = [];

  get isEmpty(): boolean {
    return this.#index.length === 0;
  }

  /** A bush: its top, and ring after ring from there down to its foot. */
  add(bush: TeaBush): this {
    const { x, y, z, radius, height, riseX, riseZ, turn, fresh } = bush;
    const top = this.#positions.length / 3;
    const tone = 0.88 + chance(x, z) * 0.22;
    BUSH_OUTLINE.forEach(([out, up], ring) => {
      const color = LEAF[ring] ?? YOUNG;
      const pale = Math.max(1 - ring * 0.42, 0) * (0.2 + fresh * 0.75);
      for (let side = 0; side < (ring === 0 ? 1 : SIDES); side += 1) {
        const [a, b, c] = [
          chance(x + side, z + ring) - 0.5,
          chance(z + side, x - ring) - 0.5,
          chance(x - side, z - ring * 3) - 0.5,
        ];
        // Every other ring is turned by half a side, so that no edge runs straight down.
        const angle = turn + ((side + (ring % 2) / 2 + a * UNEVEN.turn) / SIDES) * Math.PI * 2;
        const reach = out * radius * (1 + b * UNEVEN.out);
        const [dx, dz] = [Math.cos(angle) * reach, Math.sin(angle) * reach];
        const high = up > 0 ? up * height * (1 + c * UNEVEN.up) : up * height;
        this.#positions.push(x + dx, y + high + dx * riseX + dz * riseZ, z + dz);
        // Lit as one round shape: upwards at the top, sideways at the skirt, down below it.
        const lift = ring === 0 ? 1 : (up - 0.18) * 1.5;
        const length = Math.hypot(out, lift) || 1;
        this.#normals.push(
          (Math.cos(angle) * out) / length,
          lift / length,
          (Math.sin(angle) * out) / length,
        );
        this.#colors.push(
          (color.r + (YOUNG.r - color.r) * pale) * tone,
          (color.g + (YOUNG.g - color.g) * pale) * tone,
          (color.b + (YOUNG.b - color.b) * pale) * tone,
        );
      }
    });
    const at = (ring: number, side: number): number =>
      ring === 0 ? top : top + 1 + (ring - 1) * SIDES + (side % SIDES);
    for (let ring = 1; ring < BUSH_OUTLINE.length; ring += 1)
      for (let side = 0; side < SIDES; side += 1) {
        // Which corner of the ring above lies between two of this one, by how it was turned.
        const shift = ring % 2;
        const [a, b] = [at(ring, side), at(ring, side + 1)];
        if (ring === 1) this.#index.push(top, b, a);
        else {
          const [c, d] = [at(ring - 1, side), at(ring - 1, side + 1)];
          if (shift === 1) this.#index.push(c, d, a, d, b, a);
          else this.#index.push(c, d, b, c, b, a);
        }
      }
    return this;
  }

  build(): BufferGeometry {
    const geometry = new BufferGeometry();
    geometry.setAttribute('position', new Float32BufferAttribute(this.#positions, 3));
    geometry.setAttribute('normal', new Float32BufferAttribute(this.#normals, 3));
    geometry.setAttribute('color', new Float32BufferAttribute(this.#colors, 3));
    geometry.setIndex(this.#index);
    return geometry;
  }
}

/**
 * Đồi chè: bush beside bush along the curves of the hills, each as low, broad and uneven as it is
 * kept by those who pick it, on the wood of its own foot. What they look like from afar; close by
 * the `TeaLeaves` stand all over them, which reach as far as `leafy` says.
 */
export function createTea(tea: TeaRows, wind: RiceUniforms, leafy: IUniform<number>): Group {
  const group = new Group();
  group.name = 'tea';
  const material = createBushMaterial(wind, leafy);
  tea.hills.forEach(({ rise, bushes }, number) => {
    const count = rise.height > WEDGES.from ? WEDGES.large : WEDGES.small;
    const wedges = Array.from({ length: count }, () => new Hedges());
    for (const bush of bushes) {
      const turned = Math.atan2(bush.z - rise.z, bush.x - rise.x) / (Math.PI * 2);
      wedges[Math.floor((turned - Math.floor(turned)) * count) % count]?.add(bush);
    }
    wedges.forEach((hedges, index) => {
      if (hedges.isEmpty) return;
      const mesh = new Mesh(hedges.build(), material);
      mesh.name = `tea-${String(number)}-${String(index)}`;
      // Their shadows keep them on the ground; their own shade is painted on.
      mesh.castShadow = true;
      group.add(mesh);
    });
  });
  return group;
}
