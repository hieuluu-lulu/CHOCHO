import { Group, type Object3D } from 'three';
import type { SpawnPoint } from '../entities/Player/PlayerController';
import type { Bounds } from '../physics/CollisionWorld';
import type { Solid } from '../physics/Solid';
import type { Meadow } from './createVegetation';
import type { ColoredPart } from '../../utils/mergeColoredParts';
import type { Surface, SurfaceMaterials } from './surfaces';
import { bakeSurface, WorldBuilder } from './WorldBuilder';

/** A finished place to play in: what is drawn, what is solid and where to start. */
export interface Level {
  readonly object: Object3D;
  readonly solids: readonly Solid[];
  /** Leaving these bounds puts the player back at the spawn. */
  readonly bounds: Bounds;
  readonly spawns: Readonly<Record<string, SpawnPoint>>;
  readonly defaultSpawn: string;
  /** Ground that grows grass and weeds. */
  readonly meadows: readonly Meadow[];
  /** Poses whatever moves by itself, such as lanterns, for a point in simulation time. */
  pose(time: number): void;
}

/**
 * Surfaces with enough triangles to be worth culling chunk by chunk. The others (signs, tiles,
 * brick, roofs and so on) add up to little, so one mesh each for the whole level is cheaper than
 * a draw call per chunk.
 */
const CHUNKED: ReadonlySet<Surface> = new Set(['plain', 'trim', 'plaster']);

/**
 * Builds a level in chunks. The heavy surfaces of a chunk are baked and culled on their own, so
 * only the part of the world in view is drawn.
 */
export class LevelBuilder {
  readonly #chunks = new Map<string, { world: WorldBuilder; castShadow: boolean }>();

  /** The chunk with this name, created on first use. */
  chunk(name: string, { castShadow = true }: { castShadow?: boolean } = {}): WorldBuilder {
    let chunk = this.#chunks.get(name);
    if (!chunk) {
      chunk = { world: new WorldBuilder(), castShadow };
      this.#chunks.set(name, chunk);
    }
    return chunk.world;
  }

  build(materials: SurfaceMaterials): { object: Group; solids: Solid[] } {
    const object = new Group();
    const solids: Solid[] = [];
    const shared = new Map<Surface, ColoredPart[]>();
    for (const [name, { world, castShadow }] of this.#chunks) {
      solids.push(...world.solids);
      for (const [surface, parts] of world.takeParts()) {
        if (CHUNKED.has(surface)) {
          object.add(bakeSurface(`${name}-${surface}`, surface, parts, materials, castShadow));
        } else {
          shared.set(surface, [...(shared.get(surface) ?? []), ...parts]);
        }
      }
    }
    for (const [surface, parts] of shared) {
      object.add(bakeSurface(`level-${surface}`, surface, parts, materials, true));
    }
    return { object, solids };
  }
}
