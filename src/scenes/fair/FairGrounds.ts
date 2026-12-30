import { Group, Mesh, type BufferGeometry, type Camera, type Object3D } from 'three';
import { LampShine } from '../../game/entities/Fair/LampShine';
import { PaperLanterns } from '../../game/entities/Fair/PaperLanterns';
import type { CollisionWorld } from '../../game/physics/CollisionWorld';
import type { Solid } from '../../game/physics/Solid';
import type { AreaFair } from '../../game/world/Area';
import { NightLights } from '../../game/world/night/NightLights';

/** So far under the ground is what is not there. */
const NOWHERE = -500;

type Movable<T> = T extends Solid ? { -readonly [Key in keyof T]: T[Key] } : never;

/** What stands there, once it has been built. */
interface Raised {
  readonly object: Object3D;
  readonly lanterns: PaperLanterns;
  readonly lights: NightLights;
  readonly shine: LampShine;
  readonly solids: readonly Movable<Solid>[];
}

/**
 * What is on the ground of the fair only while there is one: lanterns and flags over it, the stalls
 * and the mat. It is built when it is first wanted, and put away afterwards: then nobody sees it, and
 * nobody walks into it.
 */
export class FairGrounds {
  readonly object = new Group();
  readonly #raise: AreaFair['raise'] | null;
  readonly #world: CollisionWorld;
  #raised: Raised | null = null;
  #up = false;
  #dusk = 0;

  constructor(raise: AreaFair['raise'] | null, world: CollisionWorld) {
    this.#raise = raise;
    this.#world = world;
    this.object.name = 'fair-grounds';
    this.object.visible = false;
  }

  /** Whether it has been put up: on the day of a fair, until the morning after it. */
  set up(up: boolean) {
    if (up === this.#up) return;
    this.#up = up;
    this.object.visible = up;
    if (this.#raised) this.#move(this.#raised.solids, up ? -NOWHERE : NOWHERE);
    else if (this.#raise) this.#raised = this.#build(this.#raise());
  }

  setDusk(dusk: number): void {
    this.#dusk = dusk;
    if (this.#raised) this.#light(this.#raised);
  }

  /** Call after the camera has been placed. */
  cull(time: number, camera: Camera): void {
    if (this.#up) this.#raised?.lanterns.update(time, camera);
  }

  dispose(): void {
    this.#raised?.lanterns.dispose();
    this.#raised?.shine.dispose();
    this.#raised?.object.traverse((part) => {
      if (part instanceof Mesh) (part.geometry as BufferGeometry).dispose();
    });
  }

  #build(raising: ReturnType<AreaFair['raise']>): Raised {
    const { object, solids, lights: spots, lanterns: papers, shine: airs } = raising;
    const world = this.#world;
    const lights = new NightLights(spots);
    const lanterns = new PaperLanterns(papers, (x, z) => world.groundHeight(x, z, 0.1, 0.6));
    const own = solids.map((solid) => ({ ...solid }));
    for (const solid of own) {
      const { x, z } = solid;
      world.addMover(solid, { minX: x, maxX: x, minZ: z, maxZ: z });
    }
    const raised = { object, lanterns, lights, shine: new LampShine(airs), solids: own };
    this.#light(raised);
    this.object.add(object, lights.object, lanterns.object, raised.shine.object);
    return raised;
  }

  #light({ lights, lanterns, shine }: Raised): void {
    for (const each of [lights, lanterns, shine]) each.setDusk(this.#dusk);
  }

  #move(solids: readonly Movable<Solid>[], by: number): void {
    for (const solid of solids) {
      solid.minY += by;
      solid.maxY += by;
    }
  }
}
