import {
  BoxGeometry,
  CylinderGeometry,
  Group,
  Mesh,
  PlaneGeometry,
  type BufferGeometry,
} from 'three';
import { PALETTE } from '../../data/palette';
import { mergeColoredParts, type ColoredPart } from '../../utils/mergeColoredParts';
import type { UvRect } from '../assets/signAtlas';
import type { Bounds } from '../physics/CollisionWorld';
import type { Solid } from '../physics/Solid';
import { applyBoxUv, castsShadow, isTiled, type Surface, type SurfaceMaterials } from './surfaces';

/** Position in meters and rotation around Y in radians. For boxes and cylinders `y` is the underside. */
export interface Offset {
  readonly x?: number;
  readonly y?: number;
  readonly z?: number;
  readonly yaw?: number;
}

interface SurfacePart extends ColoredPart {
  readonly surface: Surface;
}

/** Anything props can be placed into: a whole area, or a larger prop. */
export interface Placer {
  /** Builds a prop in its own coordinates, then rotates and moves it into place. */
  place(origin: Offset, build: (prop: PropBuilder) => void): void;
}

/** One prop under construction, in its own coordinates: origin on the ground, front towards -Z. */
export class PropBuilder implements Placer {
  readonly parts: SurfacePart[] = [];
  readonly solids: Solid[] = [];

  /** Visible box without collision. A tiled surface is projected onto it at real-world scale. */
  box(
    color: string,
    width: number,
    height: number,
    depth: number,
    at: Offset = {},
    surface: Surface = 'plain',
  ): this {
    const geometry = new BoxGeometry(width, height, depth);
    if (isTiled(surface)) applyBoxUv(geometry, surface);
    return this.shape(geometry, color, { ...at, y: (at.y ?? 0) + height / 2 }, surface);
  }

  /** Visible upright cylinder or, with `topRadius`, cone frustum; without collision. */
  cylinder(
    color: string,
    radius: number,
    height: number,
    at: Offset & { readonly topRadius?: number; readonly sides?: number } = {},
  ): this {
    const geometry = new CylinderGeometry(at.topRadius ?? radius, radius, height, at.sides ?? 14);
    return this.shape(geometry, color, { ...at, y: (at.y ?? 0) + height / 2 });
  }

  /**
   * Any visible geometry without collision. The geometry is consumed. For a tiled surface the
   * caller lays out the texture coordinates, e.g. with `applyBoxUv`.
   */
  shape(
    geometry: BufferGeometry,
    color: string,
    { x = 0, y = 0, z = 0, yaw = 0 }: Offset = {},
    surface: Surface = 'plain',
  ): this {
    if (yaw !== 0) geometry.rotateY(yaw);
    geometry.translate(x, y, z);
    this.parts.push({ geometry, color, surface });
    return this;
  }

  /** Flat sign from the atlas, readable from the front (-Z). `y` is its lower edge. */
  sign(region: UvRect, width: number, height: number, at: Offset = {}): this {
    const plane = new PlaneGeometry(width, height).rotateY(Math.PI);
    const uvs = plane.getAttribute('uv');
    for (let i = 0; i < uvs.count; i += 1) {
      uvs.setXY(
        i,
        region.u0 + uvs.getX(i) * (region.u1 - region.u0),
        region.v0 + uvs.getY(i) * (region.v1 - region.v0),
      );
    }
    return this.shape(plane, PALETTE.white, { ...at, y: (at.y ?? 0) + height / 2 }, 'sign');
  }

  /** Invisible box that blocks movement and the camera. */
  solidBox(
    width: number,
    height: number,
    depth: number,
    { x = 0, y = 0, z = 0, yaw = 0 }: Offset = {},
  ): this {
    const [halfX, halfZ] = [width / 2, depth / 2];
    this.solids.push({ kind: 'box', x, z, halfX, halfZ, yaw, minY: y, maxY: y + height });
    return this;
  }

  /** Invisible upright cylinder that blocks movement and the camera. */
  solidCylinder(radius: number, height: number, { x = 0, y = 0, z = 0 }: Offset = {}): this {
    this.solids.push({ kind: 'cylinder', x, z, radius, minY: y, maxY: y + height });
    return this;
  }

  /**
   * Builds fine detail, such as window frames and railings: everything of flat colour made inside
   * becomes `trim`, which casts no shadow.
   */
  asTrim(build: (prop: PropBuilder) => void): this {
    const prop = new PropBuilder();
    build(prop);
    for (const part of prop.parts) {
      this.parts.push(part.surface === 'plain' ? { ...part, surface: 'trim' } : part);
    }
    this.solids.push(...prop.solids);
    return this;
  }

  place({ x = 0, y = 0, z = 0, yaw = 0 }: Offset, build: (prop: PropBuilder) => void): void {
    const prop = new PropBuilder();
    build(prop);
    const cos = Math.cos(yaw);
    const sin = Math.sin(yaw);

    for (const part of prop.parts) {
      if (yaw !== 0) part.geometry.rotateY(yaw);
      part.geometry.translate(x, y, z);
      this.parts.push(part);
    }
    for (const solid of prop.solids) {
      const placed = {
        x: x + solid.x * cos + solid.z * sin,
        z: z - solid.x * sin + solid.z * cos,
        minY: solid.minY + y,
        maxY: solid.maxY + y,
      };
      this.solids.push(
        solid.kind === 'box'
          ? { ...solid, ...placed, yaw: solid.yaw + yaw }
          : { ...solid, ...placed },
      );
    }
  }
}

/**
 * Collects props and bakes everything visible into one vertex-coloured mesh per surface, so a whole
 * area costs a handful of draw calls. Colliders are gathered alongside, in world coordinates.
 */
export class WorldBuilder implements Placer {
  readonly #root = new PropBuilder();

  get solids(): readonly Solid[] {
    return this.#root.solids;
  }

  place(origin: Offset, build: (prop: PropBuilder) => void): void {
    this.#root.place(origin, build);
  }

  /**
   * Flat ground at height `y`. Its texture follows world coordinates, so neighbouring floors of the
   * same surface join without a seam.
   */
  floor(color: string, surface: Surface, { minX, maxX, minZ, maxZ }: Bounds, y = 0.02): void {
    const plane = new PlaneGeometry(maxX - minX, maxZ - minZ).rotateX(-Math.PI / 2);
    plane.translate((minX + maxX) / 2, y, (minZ + maxZ) / 2);
    if (isTiled(surface)) applyBoxUv(plane, surface);
    this.#root.parts.push({ geometry: plane, color, surface });
  }

  /** Hands over everything placed so far, grouped by surface, and forgets it. */
  takeParts(): Map<Surface, ColoredPart[]> {
    const bySurface = new Map<Surface, ColoredPart[]>();
    for (const part of this.#root.parts) {
      const parts = bySurface.get(part.surface) ?? [];
      parts.push(part);
      bySurface.set(part.surface, parts);
    }
    this.#root.parts.length = 0;
    return bySurface;
  }

  /** Bakes everything placed so far. Call once, when the area is complete. */
  build(
    name: string,
    materials: SurfaceMaterials,
    { castShadow = true }: { castShadow?: boolean } = {},
  ): Group {
    const area = new Group();
    area.name = name;
    for (const [surface, parts] of this.takeParts()) {
      area.add(bakeSurface(`${name}-${surface}`, surface, parts, materials, castShadow));
    }
    return area;
  }
}

/** Merges the parts of one surface into a mesh. */
export function bakeSurface(
  name: string,
  surface: Surface,
  parts: readonly ColoredPart[],
  materials: SurfaceMaterials,
  castShadow: boolean,
): Mesh {
  const mesh = new Mesh(mergeColoredParts(parts), materials[surface]);
  mesh.name = name;
  mesh.castShadow = castShadow && castsShadow(surface);
  mesh.receiveShadow = true;
  return mesh;
}
