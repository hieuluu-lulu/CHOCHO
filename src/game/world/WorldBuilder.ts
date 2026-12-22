import { BoxGeometry, CylinderGeometry, Group, Mesh, type BufferGeometry } from 'three';
import { mergeColoredParts, type ColoredPart } from '../../utils/mergeColoredParts';
import type { Solid } from '../physics/Solid';
import { applyBoxUv, type Surface, type SurfaceMaterials } from './surfaces';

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

/** One prop under construction, in its own coordinates: origin on the ground, front towards -Z. */
export class PropBuilder {
  readonly parts: SurfacePart[] = [];
  readonly solids: Solid[] = [];

  /** Visible box without collision. A textured surface is projected onto it at real-world scale. */
  box(
    color: string,
    width: number,
    height: number,
    depth: number,
    at: Offset = {},
    surface: Surface = 'plain',
  ): this {
    const geometry = new BoxGeometry(width, height, depth);
    if (surface !== 'plain') applyBoxUv(geometry, surface);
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
   * Any visible geometry without collision. The geometry is consumed. For a textured surface the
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

  /**
   * Invisible barrier where nothing is to be seen, like over water or above a fence one can look
   * over: it blocks movement, but neither the camera nor a line of sight.
   */
  barrierBox(
    width: number,
    height: number,
    depth: number,
    { x = 0, y = 0, z = 0, yaw = 0 }: Offset = {},
  ): this {
    const [halfX, halfZ] = [width / 2, depth / 2];
    this.solids.push({
      kind: 'box',
      x,
      z,
      halfX,
      halfZ,
      yaw,
      minY: y,
      maxY: y + height,
      unseen: true,
    });
    return this;
  }

  /** Invisible upright cylinder that blocks movement and the camera. */
  solidCylinder(radius: number, height: number, { x = 0, y = 0, z = 0 }: Offset = {}): this {
    this.solids.push({ kind: 'cylinder', x, z, radius, minY: y, maxY: y + height });
    return this;
  }
}

/**
 * Collects props and bakes everything visible into one vertex-coloured mesh per surface, so a whole
 * area costs a handful of draw calls. Colliders are gathered alongside, in world coordinates.
 */
export class WorldBuilder {
  readonly solids: Solid[] = [];
  readonly #parts = new Map<Surface, ColoredPart[]>();
  /** Where the coordinates of everything placed are measured from; see `within`. */
  #frame: Required<Offset> = { x: 0, y: 0, z: 0, yaw: 0 };

  /**
   * Gives everything that `build` places a frame of its own, so a house lot or a whole street can
   * be laid out in its own coordinates, front towards -Z, and then turned and moved as one. Frames
   * nest.
   */
  within(frame: Offset, build: () => void): void {
    const outer = this.#frame;
    this.#frame = this.#resolve(frame);
    try {
      build();
    } finally {
      this.#frame = outer;
    }
  }

  /** Builds one prop in its own coordinates, then rotates and moves it into place. */
  place(origin: Offset, build: (prop: PropBuilder) => void): void {
    const { x, y, z, yaw } = this.#resolve(origin);
    const prop = new PropBuilder();
    build(prop);
    const cos = Math.cos(yaw);
    const sin = Math.sin(yaw);

    for (const part of prop.parts) {
      part.geometry.rotateY(yaw);
      part.geometry.translate(x, y, z);
      const parts = this.#parts.get(part.surface) ?? [];
      parts.push(part);
      this.#parts.set(part.surface, parts);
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

  /** Bakes everything placed so far. Call once, when the area is complete. */
  build(
    name: string,
    materials: SurfaceMaterials,
    { castShadow = true }: { castShadow?: boolean } = {},
  ): Group {
    const area = new Group();
    area.name = name;
    for (const [surface, parts] of this.#parts) {
      const mesh = new Mesh(mergeColoredParts(parts), materials[surface]);
      mesh.name = `${name}-${surface}`;
      mesh.castShadow = castShadow;
      mesh.receiveShadow = true;
      area.add(mesh);
    }
    this.#parts.clear();
    return area;
  }

  /** An offset in the current frame, in world coordinates. */
  #resolve({ x = 0, y = 0, z = 0, yaw = 0 }: Offset): Required<Offset> {
    const frame = this.#frame;
    const cos = Math.cos(frame.yaw);
    const sin = Math.sin(frame.yaw);
    return {
      x: frame.x + x * cos + z * sin,
      y: frame.y + y,
      z: frame.z - x * sin + z * cos,
      yaw: frame.yaw + yaw,
    };
  }
}
