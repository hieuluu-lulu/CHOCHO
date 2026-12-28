import { Group, type Camera } from 'three';
import { RedLanterns } from '../game/entities/Tet/RedLanterns';
import type { CollisionWorld } from '../game/physics/CollisionWorld';
import type { Solid } from '../game/physics/Solid';
import type { AreaTet } from '../game/world/Area';
import { hangOn } from '../game/world/kit/lanternLine';
import { NightLights } from '../game/world/night/NightLights';

/** So far under the ground is what is not there. */
const NOWHERE = -500;

type Movable<T> = T extends Solid ? { -readonly [Key in keyof T]: T[Key] } : never;

/**
 * What is put up in the village for Tết. It is built when it is first wanted, and put away
 * afterwards: then nobody sees it, and nobody walks into it.
 */
export class TetGrounds {
  readonly object = new Group();
  readonly #lanterns: RedLanterns;
  readonly #lights: NightLights;
  readonly #solids: readonly Movable<Solid>[];
  #up = true;

  constructor(tet: AreaTet, year: string, world: CollisionWorld) {
    const { object, solids, lights } = tet.raise(year);
    this.#lights = new NightLights(lights);
    this.#lanterns = new RedLanterns(tet.places.lines.flatMap(hangOn), (x, z) =>
      world.groundHeight(x, z, 0.1, 0.6),
    );
    this.#solids = solids.map((solid) => ({ ...solid }));
    for (const solid of this.#solids) {
      const { x, z } = solid;
      world.addMover(solid, { minX: x, maxX: x, minZ: z, maxZ: z });
    }
    this.object.name = 'tet-grounds';
    this.object.add(object, this.#lights.object, this.#lanterns.object);
  }

  /** Whether all of it stands there, or is put away. */
  set up(up: boolean) {
    if (up === this.#up) return;
    this.#up = up;
    this.object.visible = up;
    for (const solid of this.#solids) {
      const by = up ? -NOWHERE : NOWHERE;
      solid.minY += by;
      solid.maxY += by;
    }
  }

  setDusk(dusk: number): void {
    this.#lights.setDusk(dusk);
    this.#lanterns.setDusk(dusk);
  }

  /** Call after the camera has been placed. */
  cull(time: number, camera: Camera): void {
    if (this.#up) this.#lanterns.update(time, camera);
  }

  dispose(): void {
    this.#lanterns.dispose();
  }
}
