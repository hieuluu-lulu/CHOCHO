import {
  BufferGeometry,
  Color,
  Float32BufferAttribute,
  Group,
  Mesh,
  MeshLambertMaterial,
} from 'three';
import { PALETTE } from '../../data/palette';
import type { Bounds } from '../physics/CollisionWorld';

/** A stretch of farmland, cut into plots. */
export interface PaddyRegion extends Bounds {
  /** The direction the rows of rice run in: pick the one that leads away from the onlooker. */
  readonly rows: 'x' | 'z';
}

/** One plot, with what grows on it. */
export interface PaddyPlot extends PaddyRegion {
  readonly crop: string;
}

/** Plots that are drawn together, each with its rows of rice. */
export interface PaddyField {
  readonly id: string;
  readonly plots: readonly PaddyPlot[];
}

export interface PaddyPlan {
  readonly regions: readonly PaddyRegion[];
  /** Plots that reach into this area get rows of rice plants; the rest are flat colour. */
  readonly detailed: Bounds;
  /** Ditches and other open water. A round one is an oval that fills its bounds. */
  readonly water: readonly (Bounds & { readonly round?: boolean })[];
  /** Fields that are cut up already, because one can walk into them. */
  readonly fields?: readonly PaddyField[];
  /** Whether rice stands at a spot; where a road crosses a plot it does not. */
  readonly isOpen?: (x: number, z: number) => boolean;
}

/** Plots lie just above the grass, which shows between them as the bunds. */
const PLOT_HEIGHT = 0.03;
const WATER_HEIGHT = 0.04;
const OVAL_SIDES = 48;
const BUND = 0.7;
const PLOT = { min: 8.5, max: 14 } as const;
const ROW = { spacing: 0.5, width: 0.3, height: 0.34 } as const;
/** Along a row it is looked every so often whether something crosses it. */
const ROW_CHECK = 0.8;
/** Mostly green, some young and pale, some ripe. */
const CROPS = [
  PALETTE.riceGreen,
  PALETTE.riceGreen,
  PALETTE.riceGreen,
  PALETTE.riceYoung,
  PALETTE.riceYoung,
  PALETTE.riceGold,
] as const;

/**
 * Rice paddies: flat plots in the greens and gold of the crop, the nearest ones combed with rows
 * of plants, plus the water of the ditches. One mesh for the far land, and one for every field
 * that can be walked into. Scenery only; it has no collision and neither casts nor needs a shadow.
 */
export function createPaddies(random: () => number, plan: PaddyPlan): Group {
  const object = new Group();
  object.name = 'paddies';
  const material = new MeshLambertMaterial({ vertexColors: true });
  const add = (name: string, plots: PaddyMesh): void => {
    const mesh = new Mesh(plots.build(), material);
    mesh.name = name;
    object.add(mesh);
  };
  const mesh = new PaddyMesh();
  for (const water of plan.water) {
    const { minX, maxX, minZ, maxZ } = water;
    if (water.round) mesh.oval(water, WATER_HEIGHT, mesh.tone(PALETTE.water));
    else mesh.quad(minX, minZ, maxX, maxZ, WATER_HEIGHT, mesh.tone(PALETTE.water));
  }
  for (const region of plan.regions) {
    for (const plot of cutPlots(region, random)) {
      const { minX, maxX, minZ, maxZ, rows, crop } = plot;
      if (overlaps(plot, plan.detailed)) mesh.rows(plot, rows, crop);
      else mesh.quad(minX, minZ, maxX, maxZ, PLOT_HEIGHT, mesh.tone(crop));
    }
  }
  add('paddies-far', mesh);
  for (const { id, plots } of plan.fields ?? []) {
    const field = new PaddyMesh();
    for (const plot of plots) field.rows(plot, plot.rows, plot.crop, plan.isOpen);
    add(`paddies-${id}`, field);
  }
  return object;
}

/** Cuts farmland into plots with bunds between them, and says what grows on each. */
export function cutPlots(region: PaddyRegion, random: () => number): PaddyPlot[] {
  const plots: PaddyPlot[] = [];
  for (const [minX, maxX] of cut(region.minX, region.maxX, random)) {
    for (const [minZ, maxZ] of cut(region.minZ, region.maxZ, random)) {
      const crop = CROPS[Math.floor(random() * CROPS.length)] ?? PALETTE.riceGreen;
      plots.push({ minX, maxX, minZ, maxZ, rows: region.rows, crop });
    }
  }
  return plots;
}

/** Cuts a stretch into plots of varying width with a bund between them. */
function cut(from: number, to: number, random: () => number): (readonly [number, number])[] {
  const plots: (readonly [number, number])[] = [];
  let start = from;
  while (to - start > PLOT.min) {
    const rest = to - start;
    const size = rest < PLOT.max + PLOT.min ? rest : PLOT.min + random() * (PLOT.max - PLOT.min);
    plots.push([start + BUND / 2, start + size - BUND / 2]);
    start += size;
  }
  return plots;
}

export function overlaps(a: Bounds, b: Bounds): boolean {
  return a.minX < b.maxX && a.maxX > b.minX && a.minZ < b.maxZ && a.maxZ > b.minZ;
}

/** The parts of a line that are open, from one end to the other. */
function openRuns(
  from: number,
  to: number,
  open: (at: number) => boolean,
): (readonly [from: number, to: number])[] {
  const runs: (readonly [number, number])[] = [];
  const steps = Math.max(1, Math.ceil((to - from) / ROW_CHECK));
  let start: number | null = null;
  for (let step = 0; step <= steps; step += 1) {
    const at = from + ((to - from) * step) / steps;
    if (open(at)) {
      start ??= at;
      if (step < steps) continue;
    }
    const end = step === steps && open(at) ? to : from + ((to - from) * (step - 1)) / steps;
    if (start !== null && end > start) runs.push([start, end]);
    start = null;
  }
  return runs;
}

/** Collects coloured triangles that face up or lean. */
class PaddyMesh {
  readonly #positions: number[] = [];
  readonly #colors: number[] = [];
  readonly #color = new Color();

  tone(hex: string, shade = 1): readonly [number, number, number] {
    const { r, g, b } = this.#color.set(hex).multiplyScalar(shade);
    return [r, g, b];
  }

  /** A flat rectangle. */
  quad(
    x1: number,
    z1: number,
    x2: number,
    z2: number,
    y: number,
    color: readonly [number, number, number],
  ): void {
    this.#push([x1, y, z1, x1, y, z2, x2, y, z1, x2, y, z1, x1, y, z2, x2, y, z2], color);
  }

  /** A flat oval that fills some bounds. */
  oval(bounds: Bounds, y: number, color: readonly [number, number, number]): void {
    const [x, z] = [(bounds.minX + bounds.maxX) / 2, (bounds.minZ + bounds.maxZ) / 2];
    const [halfX, halfZ] = [(bounds.maxX - bounds.minX) / 2, (bounds.maxZ - bounds.minZ) / 2];
    const rim = (side: number): readonly [number, number] => {
      const angle = (side / OVAL_SIDES) * Math.PI * 2;
      return [x + Math.cos(angle) * halfX, z + Math.sin(angle) * halfZ];
    };
    for (let side = 0; side < OVAL_SIDES; side += 1) {
      const [[ax, az], [bx, bz]] = [rim(side), rim(side + 1)];
      this.#push([x, y, z, bx, y, bz, ax, y, az], color);
    }
  }

  /**
   * A plot of standing water combed with ridges of rice, each a low roof of two leaning sides.
   * They stop short of whatever is not open.
   */
  rows(
    plot: Bounds,
    along: 'x' | 'z',
    crop: string,
    isOpen?: (x: number, z: number) => boolean,
  ): void {
    const ripe = crop === PALETTE.riceGold;
    this.quad(
      plot.minX,
      plot.minZ,
      plot.maxX,
      plot.maxZ,
      PLOT_HEIGHT,
      this.tone(ripe ? PALETTE.bund : PALETTE.paddyWater),
    );
    const [from, to] = along === 'z' ? [plot.minX, plot.maxX] : [plot.minZ, plot.maxZ];
    const [first, last] = along === 'z' ? [plot.minZ, plot.maxZ] : [plot.minX, plot.maxX];
    const count = Math.floor((to - from - ROW.width) / ROW.spacing) + 1;
    const margin = (to - from - (count - 1) * ROW.spacing) / 2;
    const [low, high] = [PLOT_HEIGHT, PLOT_HEIGHT + ROW.height];
    const sides = [this.tone(crop, 0.82), this.tone(crop, 1.04)] as const;
    for (let index = 0; index < count; index += 1) {
      const ridge = from + margin + index * ROW.spacing;
      const open = (at: number): boolean =>
        !isOpen || (along === 'z' ? isOpen(ridge, at) : isOpen(at, ridge));
      for (const [start, end] of openRuns(first, last, open)) {
        for (const side of [-1, 1] as const) {
          const foot = ridge + (side * ROW.width) / 2;
          // Wound so that each side faces outwards and up.
          const [a, b] = side * (along === 'z' ? 1 : -1) > 0 ? [start, end] : [end, start];
          const corners =
            along === 'z'
              ? [
                  foot,
                  low,
                  a,
                  ridge,
                  high,
                  a,
                  foot,
                  low,
                  b,
                  foot,
                  low,
                  b,
                  ridge,
                  high,
                  a,
                  ridge,
                  high,
                  b,
                ]
              : [
                  a,
                  low,
                  foot,
                  a,
                  high,
                  ridge,
                  b,
                  low,
                  foot,
                  b,
                  low,
                  foot,
                  a,
                  high,
                  ridge,
                  b,
                  high,
                  ridge,
                ];
          this.#push(corners, sides[side === 1 ? 1 : 0]);
        }
      }
    }
  }

  build(): BufferGeometry {
    const geometry = new BufferGeometry();
    geometry.setAttribute('position', new Float32BufferAttribute(this.#positions, 3));
    geometry.setAttribute('color', new Float32BufferAttribute(this.#colors, 3));
    // No shared corners, so every triangle gets its own flat normal.
    geometry.computeVertexNormals();
    return geometry;
  }

  #push(corners: readonly number[], color: readonly [number, number, number]): void {
    this.#positions.push(...corners);
    for (let corner = 0; corner < corners.length / 3; corner += 1) this.#colors.push(...color);
  }
}
