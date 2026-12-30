import { Vector3 } from 'three';
import { VISIT_CONFIG } from '../../data/visit';
import type { Word } from '../../data/words';
import type { Performer } from '../../game/pastimes/Pastime';
import type { CollisionWorld } from '../../game/physics/CollisionWorld';
import type { Residence } from '../../game/systems/Residence';
import type { StorySystem } from '../../game/systems/StorySystem';
import { houseOf } from '../../game/systems/tenancy';
import type { Homestead } from '../../game/world/Homestead';
import type { HomeStage } from '../HomeStage';

export interface MoverSources {
  readonly residence: Residence;
  readonly world: CollisionWorld;
  readonly player: Performer;
  /** The player's place among friends; null for whoever plays alone, or among strangers. */
  readonly seat: () => number | null;
  readonly home: HomeStage;
  readonly story: Pick<StorySystem, 'rehouse'>;
  /** The player is about to live elsewhere, and does so now. */
  readonly onLeave: () => void;
  readonly onMoved: () => void;
  readonly say: (word: Word, seconds: number) => void;
}

/** Whoever is on the threshold of a house that is shut is in the way of its door. */
const DOORWAY = 1;
/** One stands on whatever is no higher than this above the land. */
const STEP = 0.4;

/**
 * Sees to it that everybody lives where they ought to: among friends each in a house of their own,
 * by the place that they have in the room. Whoever moves has their family, their garden, their
 * puppy and the way home come along; and nobody is shut into a house that somebody has left.
 */
export class HouseMover {
  readonly #sources: MoverSources;
  readonly #spot = new Vector3();

  constructor(sources: MoverSources) {
    this.#sources = sources;
  }

  /** Before a step: has whoever has come, or gone, or got their place in the room, move. */
  step(): void {
    const { residence, seat, home, story, onLeave, onMoved, say } = this.#sources;
    const index = houseOf(seat(), residence.homesteads.length);
    const moves = index !== residence.index;
    if (moves) {
      onLeave();
      residence.moveTo(index);
    }
    for (const homestead of home.settle()) this.#showOut(homestead);
    if (!moves) return;
    const { family, body } = residence.homestead;
    story.rehouse(family, body);
    onMoved();
    const line = index === 0 ? 'moved-back' : 'moved';
    say({ who: 'self', line, tone: 'note' }, VISIT_CONFIG.says);
  }

  /** Whoever is still in a house that has just been shut finds themselves in the yard before it. */
  #showOut({ places }: Homestead): void {
    const { player, world } = this.#sources;
    const { minX, maxX, minZ, maxZ } = places.room;
    const { x, z } = player.position;
    if (x < minX - DOORWAY || x > maxX + DOORWAY || z < minZ - DOORWAY || z > maxZ + DOORWAY)
      return;
    const { yard, bed } = places;
    const floor = world.groundHeight(
      yard.x,
      yard.z,
      0.1,
      world.terrainHeight(yard.x, yard.z) + STEP,
    );
    player.placeAt(this.#spot.set(yard.x, floor, yard.z), bed.out.yaw);
  }
}
