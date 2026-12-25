import {
  Color,
  Group,
  IcosahedronGeometry,
  InstancedMesh,
  Matrix4,
  MeshLambertMaterial,
  Quaternion,
  Vector3,
} from 'three';
import { PALETTE } from '../../../data/palette';
import { BAY, SEA_BOATS } from '../countryside/seaLayout';
import { addBasketBoat } from '../kit/basketBoat';
import { addSeaBoat, SEA_BOAT } from '../kit/seaBoat';
import type { SurfaceMaterials } from '../surfaces';
import type { Coast } from '../terrain/Coast';
import { WorldBuilder } from '../WorldBuilder';
import { swellAt } from './swell';

/** Basket boats that ride beyond the line of floats. */
const BASKETS = [
  { x: 343.4, z: -14, yaw: 0.4 },
  { x: 345.6, z: 66, yaw: 1.2 },
] as const;
/** A basket boat floats on the water rather than in it. */
const BASKET_LIFT = 0.05;
/** The floats of the bathing beach hang on their rope this far apart, every so many of them red. */
const FLOATS = { apart: 2.4, size: 0.15, red: 3, from: 17 } as const;
/** How far a hull gives way to the slope of a wave. */
const YIELD = { boat: 0.7, basket: 0.9 } as const;

interface Craft {
  readonly object: Group;
  readonly x: number;
  readonly z: number;
  readonly yaw: number;
  readonly lift: number;
  /** Half its length and half its width, over which it feels the water. */
  readonly half: readonly [long: number, wide: number];
  readonly gives: number;
}

/** What rides on the swell off the beach: boats at anchor, and the line of floats. */
export class SeaCraft {
  readonly object = new Group();
  readonly #coast: Coast;
  readonly #crafts: readonly Craft[];
  readonly #floats: InstancedMesh;
  readonly #spots: readonly { readonly x: number; readonly z: number; readonly out: number }[];
  readonly #at = new Vector3();
  readonly #turn = new Quaternion();
  readonly #size = new Vector3(1, 0.82, 1);
  readonly #matrix = new Matrix4();

  constructor(coast: Coast, materials: SurfaceMaterials) {
    this.#coast = coast;
    this.object.name = 'sea-craft';
    const build = (name: string, lay: (world: WorldBuilder) => void): Group => {
      const world = new WorldBuilder();
      lay(world);
      const object = world.build(name, materials, { castShadow: false });
      object.rotation.order = 'YXZ';
      this.object.add(object);
      return object;
    };
    this.#crafts = [
      ...SEA_BOATS.map(({ x, z, yaw, hull, house }): Craft => ({
        object: build('sea-boat', (world) => {
          addSeaBoat(world, { hull, house });
        }),
        ...{ x, z, yaw },
        lift: 0,
        half: [SEA_BOAT.length / 2, SEA_BOAT.beam],
        gives: YIELD.boat,
      })),
      ...BASKETS.map(({ x, z, yaw }): Craft => ({
        object: build('basket-boat', (world) => {
          addBasketBoat(world, { solid: false });
        }),
        ...{ x, z, yaw },
        lift: BASKET_LIFT,
        half: [0.9, 0.9],
        gives: YIELD.basket,
      })),
    ];
    this.#spots = floatLine(coast);
    this.#floats = new InstancedMesh(
      new IcosahedronGeometry(FLOATS.size, 1),
      new MeshLambertMaterial(),
      this.#spots.length,
    );
    this.#floats.name = 'sea-floats';
    const [red, white] = [new Color(PALETTE.warningOrange), new Color(PALETTE.wallWhite)];
    for (let index = 0; index < this.#spots.length; index += 1)
      this.#floats.setColorAt(index, index % FLOATS.red === 0 ? red : white);
    this.object.add(this.#floats);
    this.pose(0);
    this.#floats.computeBoundingSphere();
  }

  /** Where everything lies on the water at a time of the clock that moves the sea. */
  pose(time: number): void {
    for (const { object, x, z, yaw, lift, half, gives } of this.#crafts) {
      const [sin, cos] = [Math.sin(yaw), Math.cos(yaw)];
      const [long, wide] = half;
      // The bow points to -Z before it is turned.
      const [bowX, bowZ] = [-sin * long, -cos * long];
      const [sideX, sideZ] = [cos * wide, -sin * wide];
      const bow = this.#level(x + bowX, z + bowZ, time);
      const stern = this.#level(x - bowX, z - bowZ, time);
      const right = this.#level(x + sideX, z + sideZ, time);
      const left = this.#level(x - sideX, z - sideZ, time);
      object.position.set(x, (bow + stern + right + left) / 4 + lift, z);
      object.rotation.set(
        Math.atan2(bow - stern, long * 2) * gives,
        yaw,
        Math.atan2(right - left, wide * 2) * gives,
      );
    }
    this.#spots.forEach(({ x, z, out }, index) => {
      this.#at.set(x, this.#coast.plan.level + swellAt(out, z, time) + 0.02, z);
      this.#floats.setMatrixAt(index, this.#matrix.compose(this.#at, this.#turn, this.#size));
    });
    this.#floats.instanceMatrix.needsUpdate = true;
  }

  #level(x: number, z: number, time: number): number {
    return this.#coast.plan.level + swellAt(-this.#coast.inland(x, z), z, time);
  }
}

/** The floats on their rope: out from the rocks of one head, along the bay, and in to the other. */
function floatLine(coast: Coast): { x: number; z: number; out: number }[] {
  const spots: { x: number; z: number; out: number }[] = [];
  const add = (z: number, out: number): void => {
    spots.push({ x: coast.shoreAt(z) + out, z, out });
  };
  const line = BAY.swim + 0.5;
  for (let out = FLOATS.from; out < line; out += FLOATS.apart) add(BAY.north - 0.3, out);
  for (let z = BAY.north - 0.3; z < BAY.south; z += FLOATS.apart) add(z, line);
  for (let out = line; out > FLOATS.from; out -= FLOATS.apart) add(BAY.south + 0.3, out);
  return spots;
}
