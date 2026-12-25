import { Color, Group, MathUtils, type Object3D } from 'three';
import type { SurfaceMaterials } from './surfaces';

/**
 * How much brighter the lamp makes each colour in the room than the moon would: more of the red
 * than of the blue, so that it is warm in there. Tuned by eye against `createDaylight`.
 */
const LAMP = new Color().setRGB(4.3, 2.65, 1.05);
/** The lamp is lit while the evening grows dark: from the one to the other. */
const LIT = { from: 0.55, full: 1.6 } as const;
/** Through its door one makes out what is in the room from no further away than this. */
const SEEN = 38;

interface OpenHouseParts {
  /** Walls, porch and roof, with the lamps that burn there: what is taken away for whoever is in. */
  readonly shell: readonly Object3D[];
  /** Floor and furniture, made of `materials`, which nothing else is made of. */
  readonly room: Object3D;
  readonly materials: SurfaceMaterials;
  /** The middle of the house. */
  readonly x: number;
  readonly z: number;
}

/**
 * The house that one can go into. While the player is inside, its roof and walls are left out of
 * the picture, and one looks into the room as into a doll's house. At night a lamp burns in there:
 * it lights what the room is made of, and by `lamp` whoever is in it.
 */
export class OpenHouse {
  readonly object = new Group();
  /** What the colours of everything in the room are multiplied by; white by day. */
  readonly lamp = new Color(1, 1, 1);
  readonly #shell = new Group();
  readonly #parts: OpenHouseParts;

  constructor(parts: OpenHouseParts) {
    this.#parts = parts;
    this.object.name = 'open-house';
    this.#shell.add(...parts.shell);
    this.object.add(this.#shell, parts.room);
    // Once the roof is gone the trees around would throw their shadows onto the walls.
    for (const mesh of parts.room.children)
      if (mesh.name.endsWith('plaster')) mesh.receiveShadow = false;
  }

  /** Whether the player is inside. */
  set entered(inside: boolean) {
    this.#shell.visible = !inside;
  }

  setDusk(dusk: number): void {
    this.lamp.setRGB(1, 1, 1).lerp(LAMP, MathUtils.smoothstep(dusk, LIT.from, LIT.full));
    for (const material of Object.values(this.#parts.materials)) material.color.copy(this.lamp);
  }

  /** Leaves out what is too far off to be made out from where the player is. */
  pose(x: number, z: number, viewDistance: number): void {
    const away = Math.hypot(x - this.#parts.x, z - this.#parts.z);
    this.object.visible = away < viewDistance;
    this.#parts.room.visible = away < SEEN;
  }
}
