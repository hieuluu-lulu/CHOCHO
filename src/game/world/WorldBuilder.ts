import {
  BoxGeometry,
  BufferGeometry,
  CylinderGeometry,
  Float32BufferAttribute,
  Group,
  Mesh,
} from 'three';
import { mergeColoredParts, type ColoredPart } from '../../utils/mergeColoredParts';
import { STAND_SOLID, type BicycleStand } from '../entities/Bicycle/BicycleStand';
import type { BoxSolid, Solid } from '../physics/Solid';
import { SHADOW_LAYER } from '../rendering/shadowLayer';
import { BLANK } from './foliage/atlas';
import { applyBoxUv, type Surface, type SurfaceMaterials } from './surfaces';
import { withoutUndersides } from './undersides';
import { createWornWalls, weathers } from './weathering';

/** Position in meters and rotation around Y in radians. For boxes and cylinders `y` is the underside. */
export interface Offset {
  readonly x?: number;
  readonly y?: number;
  readonly z?: number;
  readonly yaw?: number;
}

/**
 * Light that is seen once it is dark: a window with a lamp behind it, the glow round a lamp, or the
 * circle that it throws on the ground. All of it is painted: it lights nothing.
 */
export type LightSpot = Required<Offset> &
  (
    | { readonly kind: 'pane'; readonly width: number; readonly height: number }
    | { readonly kind: 'glow' }
    | { readonly kind: 'pool'; readonly radius: number }
  );

/** Marks the geometry whose coordinates are those of the sheet of leaves. */
const ON_SHEET = 'on-sheet';

interface SurfacePart extends ColoredPart {
  readonly surface: Surface;
}

/** One prop under construction, in its own coordinates: origin on the ground, front towards -Z. */
export class PropBuilder {
  readonly parts: SurfacePart[] = [];
  readonly solids: Solid[] = [];
  readonly lights: LightSpot[] = [];

  /** A window that is lit at night, its front towards -Z; `y` is its lower edge. */
  pane(width: number, height: number, { x = 0, y = 0, z = 0, yaw = 0 }: Offset): this {
    this.lights.push({ kind: 'pane', width, height, x, y: y + height / 2, z, yaw });
    return this;
  }

  /** The glow round a lamp that burns at night. */
  glow({ x = 0, y = 0, z = 0 }: Offset): this {
    this.lights.push({ kind: 'glow', x, y, z, yaw: 0 });
    return this;
  }

  /** The circle of light that it throws on flat ground. */
  pool(radius: number, { x = 0, y = 0, z = 0 }: Offset): this {
    this.lights.push({ kind: 'pool', radius, x, y, z, yaw: 0 });
    return this;
  }

  /**
   * Visible box without collision. A textured surface is projected onto it at real-world scale; as
   * high as a wall, plaster and brick show the weather.
   */
  box(
    color: string,
    width: number,
    height: number,
    depth: number,
    at: Offset = {},
    surface: Surface = 'plain',
  ): this {
    const worn = surface === 'plaster' || surface === 'brick';
    const geometry =
      worn && weathers(width, height, depth)
        ? createWornWalls(width, height, depth, (at.y ?? 0) < 0.3)
        : new BoxGeometry(width, height, depth);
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
    // Flat colour lies on the blank corner of the sheet of leaves, see `createSheetMaterial`.
    if (surface === 'plain') blank(geometry);
    return this.#add(geometry, color, { x, y, z, yaw }, surface);
  }

  /**
   * Leaves, bark or cane: a visible geometry without collision that is laid out on the sheet of
   * leaves, see `foliage/atlas.ts`. The geometry is consumed.
   */
  sheet(geometry: BufferGeometry, color: string, at: Offset = {}): this {
    return this.#add(geometry, color, at, 'plain');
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

  /** Such a barrier round a small room, through whose far wall the camera does not back out. */
  hollowBox(width: number, height: number, depth: number, at: Offset = {}): this {
    this.barrierBox(width, height, depth, at);
    const room = this.solids.pop();
    if (room) this.solids.push({ ...room, hollow: true });
    return this;
  }

  /** Invisible upright cylinder that blocks movement and the camera. */
  solidCylinder(radius: number, height: number, { x = 0, y = 0, z = 0 }: Offset = {}): this {
    this.solids.push({ kind: 'cylinder', x, z, radius, minY: y, maxY: y + height });
    return this;
  }

  #add(
    geometry: BufferGeometry,
    color: string,
    { x = 0, y = 0, z = 0, yaw = 0 }: Offset,
    surface: Surface,
  ): this {
    if (yaw !== 0) geometry.rotateY(yaw);
    geometry.translate(x, y, z);
    this.parts.push({ geometry, color, surface });
    return this;
  }
}

/** Lays a whole geometry on the white corner of the sheet of leaves. */
export function blank(geometry: BufferGeometry): void {
  const uvs = geometry.getAttribute('uv');
  for (let corner = 0; corner < uvs.count; corner += 1) uvs.setXY(corner, BLANK, BLANK);
}

/**
 * Collects props and bakes everything visible into one vertex-coloured mesh per surface, so a whole
 * area costs a handful of draw calls. Colliders are gathered alongside, in world coordinates.
 */
export class WorldBuilder {
  readonly solids: Solid[] = [];
  /** What is lit at night, in world coordinates. */
  readonly lights: LightSpot[] = [];
  /** The bicycles that can be borrowed: they come and go, and are drawn apart from the rest. */
  readonly stands: BicycleStand[] = [];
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
      const geometry = withoutUndersides(part.geometry);
      // Something may have consisted of nothing else.
      if (geometry.getAttribute('position').count === 0) continue;
      const parts = this.#parts.get(part.surface) ?? [];
      parts.push({ ...part, geometry });
      this.#parts.set(part.surface, parts);
    }
    for (const light of prop.lights)
      this.lights.push({
        ...light,
        x: x + light.x * cos + light.z * sin,
        y: y + light.y,
        z: z - light.x * sin + light.z * cos,
        yaw: yaw + light.yaw,
      });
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

  /** Puts a bicycle here that anybody can borrow. It blocks the way for as long as it is there. */
  stand({ color, ...origin }: Offset & { readonly color: string }): void {
    const { x, y, z, yaw } = this.#resolve(origin);
    const { width, height, length } = STAND_SOLID;
    const body: BoxSolid = {
      ...{ kind: 'box', x, z, yaw, halfX: width / 2, halfZ: length / 2 },
      ...{ minY: y, maxY: y + height },
    };
    this.solids.push(body);
    this.stands.push({ x, y, z, yaw, color, body });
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
      if (surface === 'plain') mesh.geometry.name = ON_SHEET;
      mesh.name = `${name}-${surface}`;
      mesh.receiveShadow = true;
      area.add(mesh);
    }
    if (castShadow) area.add(createStandIn(name, area, materials));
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

/**
 * The shape of everything that was built, as one mesh that nobody sees and that casts its shadow.
 * Leaves let the sun through between them, so it knows where they lie on their sheet.
 */
function createStandIn(name: string, area: Group, materials: SurfaceMaterials): Mesh {
  const shapes = area.children.flatMap((child) =>
    child instanceof Mesh ? [(child as Mesh).geometry] : [],
  );
  const count = shapes.reduce((sum, shape) => sum + shape.getAttribute('position').count, 0);
  const corners = new Float32Array(count * 3);
  const spots = new Float32Array(count * 2);
  let at = 0;
  for (const shape of shapes) {
    const positions = shape.getAttribute('position');
    corners.set(positions.array, at * 3);
    if (shape.name === ON_SHEET) spots.set(shape.getAttribute('uv').array, at * 2);
    at += positions.count;
  }
  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new Float32BufferAttribute(corners, 3));
  geometry.setAttribute('uv', new Float32BufferAttribute(spots, 2));
  const mesh = new Mesh(geometry, materials.plain);
  mesh.name = `${name}-shadow`;
  mesh.castShadow = true;
  mesh.layers.set(SHADOW_LAYER);
  return mesh;
}
