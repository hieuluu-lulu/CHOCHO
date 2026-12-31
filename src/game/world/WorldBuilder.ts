import {
  Box3,
  BoxGeometry,
  CylinderGeometry,
  Group,
  Mesh,
  type BufferGeometry,
  type Vector3,
} from 'three';
import { Later, type Works } from '../../utils/Works';
import { STAND_SOLID, type BicycleStand } from '../entities/Bicycle/BicycleStand';
import type { BoxSolid, Solid } from '../physics/Solid';
import { SHADOW_LAYER } from '../rendering/shadowLayer';
import { bakeShapes, reachOf, type PlacedShape } from './bakeShapes';
import { BLANK } from './foliage/atlas';
import { Stretch } from './Stretch';
import { applyBoxUv, type Surface, type SurfaceMaterials } from './surfaces';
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

/** A shape that has been put somewhere; one that takes long to carve is made when it is baked. */
type PlannedShape = Omit<PlacedShape, 'geometry'> & {
  readonly geometry: BufferGeometry | Later<BufferGeometry>;
};

/** A shape of a prop, which stays as it was given until everything is baked. */
export type SurfacePart = PlannedShape & { readonly surface: Surface };

/** What is still to be carved is no larger than this, in meters from where it stands. */
const CARVED = 3;

const isCarved = (shape: PlannedShape): shape is PlacedShape => !(shape.geometry instanceof Later);
const carved = ({ geometry }: PlannedShape): BufferGeometry =>
  geometry instanceof Later ? geometry.get() : geometry;

/** Every flat-coloured box is this one, stretched. */
const BOX = new BoxGeometry(1, 1, 1);
/** Upright cylinders 1 high and 1 wide at the foot, by their sides and how wide they are on top. */
const cylinders = new Map<string, CylinderGeometry>();

function cylinderOf(top: number, sides: number): CylinderGeometry {
  const name = `${String(sides)}/${String(top)}`;
  const known = cylinders.get(name);
  if (known) return known;
  const made = new CylinderGeometry(top, 1, 1, sides);
  cylinders.set(name, made);
  return made;
}

const AS_IT_IS = { scale: null, x: 0, y: 0, z: 0, yaw: 0 } as const;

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
    const up = (at.y ?? 0) + height / 2;
    if (surface === 'plain' && width * height * depth !== 0)
      return this.#add(BOX, color, { ...at, y: up }, surface, [width, height, depth]);
    const worn = surface === 'plaster' || surface === 'brick';
    const geometry =
      worn && weathers(width, height, depth)
        ? createWornWalls(width, height, depth, (at.y ?? 0) < 0.3)
        : new BoxGeometry(width, height, depth);
    if (surface !== 'plain') applyBoxUv(geometry, surface);
    return this.shape(geometry, color, { ...at, y: up }, surface);
  }

  /** Visible upright cylinder or, with `topRadius`, cone frustum; without collision. */
  cylinder(
    color: string,
    radius: number,
    height: number,
    at: Offset & { readonly topRadius?: number; readonly sides?: number } = {},
  ): this {
    const { topRadius = radius, sides = 14 } = at;
    const up = (at.y ?? 0) + height / 2;
    // One that stands on its point has nothing at the foot to be measured by.
    if (radius * height === 0)
      return this.shape(new CylinderGeometry(topRadius, radius, height, sides), color, {
        ...at,
        y: up,
      });
    const shape = cylinderOf(topRadius / radius, sides);
    return this.#add(shape, color, { ...at, y: up }, 'plain', [radius, height, radius]);
  }

  /**
   * Any visible geometry without collision. The geometry is consumed. For a textured surface the
   * caller lays out the texture coordinates, e.g. with `applyBoxUv`.
   */
  shape(
    geometry: BufferGeometry | Later<BufferGeometry>,
    color: string,
    at: Offset = {},
    surface: Surface = 'plain',
  ): this {
    return this.#add(geometry, color, at, surface);
  }

  /**
   * Leaves, bark or cane: a visible geometry without collision that is laid out on the sheet of
   * leaves, see `foliage/atlas.ts`. The geometry is consumed.
   */
  sheet(geometry: BufferGeometry, color: string, at: Offset = {}): this {
    return this.#add(geometry, color, at, 'plain', null, false);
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

  /** The crown of a tree, which blocks like such a cylinder, but keeps nobody dry. */
  solidCrown(radius: number, height: number, at: Offset = {}): this {
    this.solidCylinder(radius, height, at);
    const crown = this.solids.pop();
    if (crown) this.solids.push({ ...crown, leafy: true });
    return this;
  }

  /**
   * All shapes with their corners where they are in this prop, and with geometries of their own,
   * for whoever bends them. They still have to be given to a prop.
   */
  settle(): (SurfacePart & PlacedShape)[] {
    return this.parts.map((part) => {
      const { scale, x, y, z, yaw } = part;
      const geometry = carved(part).clone();
      if (scale) geometry.scale(...scale);
      geometry.rotateY(yaw).translate(x, y, z);
      if (part.blank) blank(geometry);
      return { ...part, ...AS_IT_IS, geometry };
    });
  }

  /** Flat colour lies on the blank corner of the sheet of leaves, see `createSheetMaterial`. */
  #add(
    geometry: SurfacePart['geometry'],
    color: string,
    { x = 0, y = 0, z = 0, yaw = 0 }: Offset,
    surface: Surface,
    scale: SurfacePart['scale'] = null,
    blank = surface === 'plain',
  ): this {
    this.parts.push({ geometry, color, surface, scale, x, y, z, yaw, blank });
    return this;
  }
}

/** Lays a whole geometry on the white corner of the sheet of leaves. */
export function blank(geometry: BufferGeometry): void {
  const uvs = geometry.getAttribute('uv');
  for (let corner = 0; corner < uvs.count; corner += 1) uvs.setXY(corner, BLANK, BLANK);
}

export interface RaiseOptions {
  readonly castShadow: boolean;
  /** Where what can wait is planned. */
  readonly works: Works;
  readonly opening: Vector3;
  readonly sight: number;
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
  readonly #parts = new Map<Surface, PlannedShape[]>();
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
      const parts = this.#parts.get(part.surface) ?? [];
      parts.push({
        geometry: part.geometry,
        color: part.color,
        scale: part.scale,
        blank: part.blank,
        x: x + part.x * cos + part.z * sin,
        y: y + part.y,
        z: z - part.x * sin + part.z * cos,
        yaw: yaw + part.yaw,
      });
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
    const surfaces = [...this.#parts.keys()];
    const { groups, whole } = bakeShapes(
      [...this.#parts].map(([surface, shapes]) => ({
        shapes: shapes.every(isCarved)
          ? shapes
          : shapes.map((shape) => ({ ...shape, geometry: carved(shape) })),
        onSheet: surface === 'plain',
      })),
    );
    groups.forEach((geometry, index) => {
      const surface = surfaces[index];
      // Something may have consisted of nothing but what is never seen.
      if (!geometry || !surface) return;
      const mesh = new Mesh(geometry, materials[surface]);
      mesh.name = `${name}-${surface}`;
      mesh.receiveShadow = true;
      area.add(mesh);
    });
    if (castShadow) area.add(createStandIn(name, whole, materials));
    this.#parts.clear();
    return area;
  }

  /**
   * The same for a part of the world that is out of sight from `opening`, where the game begins, for
   * whoever sees as far as `sight`: that is baked when somebody comes close enough to see it, or
   * before that, when there is time. Whatever is in sight is baked at once.
   */
  raise(
    name: string,
    materials: SurfaceMaterials,
    { castShadow, works, opening, sight }: RaiseOptions,
  ): Stretch {
    const around = this.#boundsBeyond(opening, sight);
    if (!around) return new Stretch(this.build(name, materials, { castShadow }));
    for (const shapes of this.#parts.values())
      for (const { geometry } of shapes) if (geometry instanceof Later) works.plan(geometry);
    const area = new Group();
    area.name = name;
    const baking = works.later(() => {
      area.add(...this.build(name, materials, { castShadow }).children);
    });
    return new Stretch(area, baking, around);
  }

  /** What everything takes up, or a little more; null if some of it is as near as that. */
  #boundsBeyond(from: Vector3, sight: number): Box3 | null {
    const [bounds, reach] = [new Box3(), new Box3()];
    for (const shapes of this.#parts.values())
      for (const shape of shapes) {
        const { geometry } = shape;
        if (geometry instanceof Later) {
          reach.min.set(shape.x, shape.y, shape.z).subScalar(CARVED);
          reach.max.set(shape.x, shape.y, shape.z).addScalar(CARVED);
        } else reachOf({ ...shape, geometry }, reach);
        if (reach.distanceToPoint(from) < sight) return null;
        bounds.union(reach);
      }
    return bounds.distanceToPoint(from) < sight ? null : bounds;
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

/** The shape of everything that was built, as one mesh that nobody sees and that casts its shadow. */
function createStandIn(name: string, whole: BufferGeometry, materials: SurfaceMaterials): Mesh {
  const mesh = new Mesh(whole, materials.plain);
  mesh.name = `${name}-shadow`;
  mesh.castShadow = true;
  mesh.layers.set(SHADOW_LAYER);
  return mesh;
}
