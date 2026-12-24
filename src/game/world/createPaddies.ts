import { BufferGeometry, Color, Float32BufferAttribute, Group, Mesh, type Material } from 'three';
import { CROPS } from '../../data/crops';
import { PALETTE } from '../../data/palette';
import type { Bounds } from '../physics/CollisionWorld';
import { createPaddyMaterial, LAYER } from './paddy/paddyMaterial';
import { PLOT_HEIGHT, type PaddyPlot } from './paddy/paddyPlots';
import { createRiceUniforms, type RiceUniforms } from './paddy/riceShader';

/** Plots that are drawn together. */
export interface PaddyField {
  readonly id: string;
  readonly plots: readonly PaddyPlot[];
}

export interface PaddyPlan {
  /** Ditches and other open water. A round one is an oval that fills its bounds. */
  readonly water: readonly (Bounds & { readonly round?: boolean })[];
  readonly fields: readonly PaddyField[];
  /** Whether rice stands at a spot; where a road crosses a plot it does not. */
  readonly isOpen?: (x: number, z: number) => boolean;
}

const WATER_HEIGHT = 0.04;
const OVAL_SIDES = 48;
/** The body of a crop, and the layer of its tips, as shares of its height. */
const CANOPY = 0.55;
const TIPS = 0.9;
/** A plot that something crosses is cut into strips this wide, and looked at this often. */
const STRIP = 0.6;
const CHECK = 0.6;

type Tone = readonly [number, number, number];

/**
 * Rice paddies as they look from a little way off: beds of water or dry earth, and on them the
 * crop as a waving layer with sides. One mesh for the water of ditches, canals and river, and one
 * for every field. It has no collision and neither casts nor needs a shadow.
 */
export function createPaddies(
  plan: PaddyPlan,
  uniforms: RiceUniforms = createRiceUniforms(),
): Group {
  const object = new Group();
  object.name = 'paddies';
  const material: Material = createPaddyMaterial(uniforms);
  const add = (name: string, sheet: PaddySheet): void => {
    const mesh = new Mesh(sheet.build(), material);
    mesh.name = name;
    object.add(mesh);
  };
  const water = new PaddySheet();
  for (const stretch of plan.water) water.water(stretch, stretch.round === true);
  add('paddies-water', water);
  for (const { id, plots } of plan.fields) {
    const field = new PaddySheet();
    // From the top down: what lies under the tips need not be painted then.
    for (const plot of plots) field.crop(plot, plan.isOpen);
    for (const plot of plots) field.bed(plot);
    add(`paddies-${id}`, field);
  }
  return object;
}

/** Collects the triangles of a field, with what the shader wants to know of each corner. */
class PaddySheet {
  readonly #positions: number[] = [];
  readonly #colors: number[] = [];
  readonly #deep: number[] = [];
  readonly #crop: number[] = [];
  readonly #color = new Color();

  water(bounds: Bounds, round: boolean): void {
    const tone = this.#tone(PALETTE.water);
    // Open water is painted as it is: it is no bed.
    const about = [LAYER.bed, 1, 0, 0] as const;
    if (!round) {
      this.#flat(bounds, WATER_HEIGHT, tone, tone, about);
      return;
    }
    const [x, z] = [(bounds.minX + bounds.maxX) / 2, (bounds.minZ + bounds.maxZ) / 2];
    const [halfX, halfZ] = [(bounds.maxX - bounds.minX) / 2, (bounds.maxZ - bounds.minZ) / 2];
    const rim = (side: number): readonly [number, number] => {
      const angle = (side / OVAL_SIDES) * Math.PI * 2;
      return [x + Math.cos(angle) * halfX, z + Math.sin(angle) * halfZ];
    };
    for (let side = 0; side < OVAL_SIDES; side += 1) {
      const [[ax, az], [bx, bz]] = [rim(side), rim(side + 1)];
      const y = WATER_HEIGHT;
      this.#push([x, y, z, bx, y, bz, ax, y, az], tone, tone, about, [0, 0, 0]);
    }
  }

  bed(plot: PaddyPlot): void {
    const { bed, wet } = CROPS[plot.crop];
    const tone = this.#tone(bed);
    this.#flat(plot, PLOT_HEIGHT, tone, tone, [LAYER.bed, 1, 0, wet ? 1 : 0]);
  }

  /** The crop of a plot: tips, body and sides, as far as nothing crosses it. */
  crop(plot: PaddyPlot, isOpen?: (x: number, z: number) => boolean): void {
    const { height, pitch, cover, tone, deep } = CROPS[plot.crop];
    if (height === 0) return;
    const [light, dark] = [this.#tone(tone), this.#tone(deep)];
    const top = PLOT_HEIGHT + height;
    for (const part of openParts(plot, isOpen)) {
      this.#flat(part, PLOT_HEIGHT + height * TIPS, light, dark, [LAYER.tips, pitch, cover, 0]);
      this.#sides(part, top, light, dark);
      // Seedlings have no body to speak of: what is between them is the water.
      const body = plot.crop === 'seedling' || plot.crop === 'stubble' ? 0.03 : height * CANOPY;
      this.#flat(part, PLOT_HEIGHT + body, light, dark, [LAYER.canopy, pitch, cover, 0]);
    }
  }

  build(): BufferGeometry {
    const geometry = new BufferGeometry();
    const corners = this.#positions.length / 3;
    const up = new Float32Array(corners * 3);
    for (let corner = 0; corner < corners; corner += 1) up[corner * 3 + 1] = 1;
    geometry.setAttribute('position', new Float32BufferAttribute(this.#positions, 3));
    // The sides are lit like the rest: they are leaves, not walls.
    geometry.setAttribute('normal', new Float32BufferAttribute(up, 3));
    geometry.setAttribute('color', new Float32BufferAttribute(this.#colors, 3));
    geometry.setAttribute('deep', new Float32BufferAttribute(this.#deep, 3));
    geometry.setAttribute('crop', new Float32BufferAttribute(this.#crop, 4));
    return geometry;
  }

  #tone(hex: string): Tone {
    const { r, g, b } = this.#color.set(hex);
    return [r, g, b];
  }

  #flat(
    { minX, maxX, minZ, maxZ }: Bounds,
    y: number,
    tone: Tone,
    deep: Tone,
    [layer, pitch, cover, last]: readonly [number, number, number, number],
  ): void {
    this.#push(
      [minX, y, minZ, minX, y, maxZ, maxX, y, minZ, maxX, y, minZ, minX, y, maxZ, maxX, y, maxZ],
      tone,
      deep,
      [layer, pitch, cover],
      [last, last, last, last, last, last],
    );
  }

  /** The four sides, seen from outside. */
  #sides({ minX, maxX, minZ, maxZ }: Bounds, top: number, tone: Tone, deep: Tone): void {
    const low = PLOT_HEIGHT;
    const corners = [
      [minX, minZ],
      [minX, maxZ],
      [maxX, maxZ],
      [maxX, minZ],
    ] as const;
    corners.forEach(([ax, az], side) => {
      const [bx, bz] = corners[(side + 1) % 4] ?? [ax, az];
      this.#push(
        [ax, low, az, bx, low, bz, bx, top, bz, ax, low, az, bx, top, bz, ax, top, az],
        tone,
        deep,
        [LAYER.side, 1, 1],
        [0, 0, 1, 0, 1, 1],
      );
    });
  }

  #push(
    corners: readonly number[],
    tone: Tone,
    deep: Tone,
    about: readonly [layer: number, pitch: number, cover: number, ...unknown[]],
    last: readonly number[],
  ): void {
    this.#positions.push(...corners);
    for (let corner = 0; corner < corners.length / 3; corner += 1) {
      this.#colors.push(...tone);
      this.#deep.push(...deep);
      this.#crop.push(about[0], about[1], about[2], last[corner] ?? 0);
    }
  }
}

/** The plot itself if nothing crosses it, else strips of it that stop short of what does. */
function openParts(plot: Bounds, isOpen?: (x: number, z: number) => boolean): readonly Bounds[] {
  if (!isOpen) return [plot];
  const { minX, maxX, minZ, maxZ } = plot;
  const [columns, checks] = [
    Math.max(1, Math.round((maxX - minX) / STRIP)),
    Math.max(1, Math.round((maxZ - minZ) / CHECK)),
  ];
  const [width, step] = [(maxX - minX) / columns, (maxZ - minZ) / checks];
  const parts: Bounds[] = [];
  let whole = true;
  for (let column = 0; column < columns; column += 1) {
    const left = minX + column * width;
    let start: number | null = null;
    for (let check = 0; check <= checks; check += 1) {
      const z = minZ + check * step;
      const open =
        check < checks && [left, left + width].every((x) => isOpen(x, z) && isOpen(x, z + step));
      if (open) start ??= z;
      else {
        if (check < checks) whole = false;
        if (start !== null) parts.push({ minX: left, maxX: left + width, minZ: start, maxZ: z });
        start = null;
      }
    }
  }
  return whole ? [plot] : parts;
}
