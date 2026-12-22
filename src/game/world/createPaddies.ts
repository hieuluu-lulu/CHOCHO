import { BufferGeometry, Color, Float32BufferAttribute, Mesh, MeshLambertMaterial } from 'three';
import { PALETTE } from '../../data/palette';
import type { Bounds } from '../physics/CollisionWorld';

/** A stretch of farmland, cut into plots. */
export interface PaddyRegion extends Bounds {
  /** The direction the rows of rice run in: pick the one that leads away from the onlooker. */
  readonly rows: 'x' | 'z';
}

export interface PaddyPlan {
  readonly regions: readonly PaddyRegion[];
  /** Plots that reach into this area get rows of rice plants; the rest are flat colour. */
  readonly detailed: Bounds;
  /** Ditches and other open water. */
  readonly water: readonly Bounds[];
}

/** Plots lie just above the grass, which shows between them as the bunds. */
const PLOT_HEIGHT = 0.03;
const WATER_HEIGHT = 0.04;
const BUND = 0.7;
const PLOT = { min: 8.5, max: 14 } as const;
const ROW = { spacing: 0.5, width: 0.3, height: 0.34 } as const;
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
 * Rice paddies: one mesh of flat plots in the greens and gold of the crop, the nearest ones
 * combed with rows of plants, plus the water of the ditches. Scenery only; it has no collision
 * and neither casts nor needs a shadow.
 */
export function createPaddies(random: () => number, plan: PaddyPlan): Mesh {
  const mesh = new PaddyMesh();
  for (const { minX, maxX, minZ, maxZ } of plan.water) {
    mesh.quad(minX, minZ, maxX, maxZ, WATER_HEIGHT, mesh.tone(PALETTE.water));
  }
  for (const region of plan.regions) {
    for (const [minX, maxX] of cut(region.minX, region.maxX, random)) {
      for (const [minZ, maxZ] of cut(region.minZ, region.maxZ, random)) {
        const crop = CROPS[Math.floor(random() * CROPS.length)] ?? PALETTE.riceGreen;
        const plot = { minX, maxX, minZ, maxZ };
        if (overlaps(plot, plan.detailed)) mesh.rows(plot, region.rows, crop);
        else mesh.quad(minX, minZ, maxX, maxZ, PLOT_HEIGHT, mesh.tone(crop));
      }
    }
  }
  const paddies = new Mesh(mesh.build(), new MeshLambertMaterial({ vertexColors: true }));
  paddies.name = 'paddies';
  return paddies;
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

function overlaps(a: Bounds, b: Bounds): boolean {
  return a.minX < b.maxX && a.maxX > b.minX && a.minZ < b.maxZ && a.maxZ > b.minZ;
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

  /** A plot of standing water combed with ridges of rice, each a low roof of two leaning sides. */
  rows(plot: Bounds, along: 'x' | 'z', crop: string): void {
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
    const [start, end] = along === 'z' ? [plot.minZ, plot.maxZ] : [plot.minX, plot.maxX];
    const count = Math.floor((to - from - ROW.width) / ROW.spacing) + 1;
    const margin = (to - from - (count - 1) * ROW.spacing) / 2;
    const [low, high] = [PLOT_HEIGHT, PLOT_HEIGHT + ROW.height];
    const sides = [this.tone(crop, 0.82), this.tone(crop, 1.04)] as const;
    for (let index = 0; index < count; index += 1) {
      const ridge = from + margin + index * ROW.spacing;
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
