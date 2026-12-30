import { Color, Group, MathUtils, Mesh, type Object3D } from 'three';
import type { Bounds, Point3 } from '../physics/CollisionWorld';
import { nightfall } from './daytime';
import { VERANDA_FLOOR } from './kit/countryHouseFrame';
import type { SurfaceMaterials } from './surfaces';

/**
 * How much brighter the lamp makes each colour in the room than the moon would: more of the red
 * than of the blue, so that it is warm in there. Tuned by eye against `createDaylight`.
 */
const LAMP = new Color().setRGB(4.3, 2.65, 1.05);
/** The evening sun is all orange; what of it comes in through the windows is softer than that. */
const INDOORS = new Color().setRGB(0.85, 1.35, 1.17);
/** What is left at night of the light of the evening, by its colours. */
const LEFT = new Color().setRGB(0.17, 0.43, 0.92);
/** Once a family sleeps only a small lamp is left on: so much of the light goes. */
const PUT_OUT = 0.6;
/** Nobody is in a house who is over its ceiling. */
const CEILING = 2.9;

export interface OpenHouseParts {
  /** Walls, porch and roof, with the lamps that burn there; none if something else has them. */
  readonly shell: readonly Object3D[];
  /** Floor, ceiling, inner walls and furniture, made of `materials`, which nothing else is made of. */
  readonly room: Object3D;
  readonly materials: SurfaceMaterials;
  /** Within its walls, out to the threshold. */
  readonly within: Bounds;
  /** Through its door one makes out what is in the room from no further away than this. */
  readonly seen: number;
}

/**
 * A house that one can go into, under its own roof. At night a lamp burns in there: it lights what
 * the room is made of, and by `lamp` whoever is in it. By day it is as light inside as outside: the
 * shadow of the house falls on the yard, and not into its own rooms.
 */
export class OpenHouse {
  readonly object = new Group();
  /** What the colours of everything in the room are multiplied by; white by day. */
  readonly lamp = new Color(1, 1, 1);
  /** Whether one can go in, or look in: a house that is shut has nothing to be seen inside. */
  open = true;
  readonly #parts: OpenHouseParts;
  #dusk = 0;
  #slumber = 0;

  constructor(name: string, parts: OpenHouseParts) {
    this.#parts = parts;
    this.object.name = name;
    this.object.add(...parts.shell, parts.room);
    // Its own roof, and the trees around, would leave the rooms in the dark.
    for (const mesh of parts.room.children) if (mesh instanceof Mesh) mesh.receiveShadow = false;
  }

  /** Whether somebody is in there, and not behind its wall. */
  holds({ x, y, z }: Point3): boolean {
    if (!this.open) return false;
    const { minX, maxX, minZ, maxZ } = this.#parts.within;
    const isIn = x > minX && x < maxX && z > minZ && z < maxZ;
    return isIn && y > VERANDA_FLOOR - 0.1 && y < CEILING;
  }

  setDusk(dusk: number): void {
    this.#dusk = dusk;
    this.#light();
  }

  /** Whoever lives there goes to bed, 0 to 1. */
  setSlumber(share: number): void {
    this.#slumber = share;
    this.#light();
  }

  #light(): void {
    const { lamp } = this;
    lamp.setRGB(1, 1, 1).lerp(INDOORS, Math.min(this.#dusk, 1));
    // As the light outside goes, the lamp makes up for it, and for no more than that.
    const night = nightfall(this.#dusk);
    const fade = (evening: number, burning: number, left: number): number =>
      MathUtils.lerp(evening, burning * left, night) / MathUtils.lerp(1, left, night);
    lamp.setRGB(
      fade(lamp.r, LAMP.r, LEFT.r),
      fade(lamp.g, LAMP.g, LEFT.g),
      fade(lamp.b, LAMP.b, LEFT.b),
    );
    lamp.multiplyScalar(1 - PUT_OUT * night * this.#slumber);
    for (const material of Object.values(this.#parts.materials)) material.color.copy(this.lamp);
  }

  /** Leaves out what is too far off to be made out from where the player is. */
  pose(x: number, z: number, viewDistance: number): void {
    const { within, seen, room } = this.#parts;
    const [toX, toZ] = [(within.minX + within.maxX) / 2 - x, (within.minZ + within.maxZ) / 2 - z];
    const away = Math.hypot(toX, toZ);
    this.object.visible = away < viewDistance;
    room.visible = this.open && away < seen;
  }
}
