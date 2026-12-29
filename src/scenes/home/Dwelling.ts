import { Group, type Camera } from 'three';
import type { KeepsakeId } from '../../data/collectibles';
import type { Furnished, FurnishingSpot } from '../../data/furnishings';
import type { CropId, GardenLook } from '../../data/garden';
import { GardenView } from '../../game/entities/Garden/GardenView';
import { HomeView, type Sleeper } from '../../game/entities/Home/HomeView';
import { NameBoard } from '../../game/entities/Home/NameBoard';
import type { CollisionWorld } from '../../game/physics/CollisionWorld';
import type { Homestead } from '../../game/world/Homestead';

/** Through the door, and over the hedge, one makes out what is somebody's own from so near. */
const SEEN = { room: 24, yard: 42, board: 46 } as const;

/** How somebody lives, as far as that is to be seen. */
export interface DwellingLook {
  /** What stands on the board at the gate. */
  readonly name: string;
  readonly furnished: Furnished;
  /** The spot where something is only held up to look at. */
  readonly tried: FurnishingSpot | null;
  readonly garden: GardenLook;
  /** The bed for which seed is chosen, and what would come of it. */
  readonly bed: number | null;
  readonly seed: CropId | null;
  /** Whoever lies in the bed. */
  readonly sleeper: Sleeper | null;
  /** What stands on the shelf; null if nobody has told. */
  readonly has: ((id: KeepsakeId) => boolean) | null;
}

/** What makes a house somebody's home: their name, their taste, and what they have sown. */
export class Dwelling {
  readonly object = new Group();
  readonly homestead: Homestead;
  readonly #room: HomeView;
  readonly #garden: GardenView;
  readonly #board: NameBoard;
  #time = 0;

  constructor(homestead: Homestead, world: CollisionWorld) {
    this.homestead = homestead;
    const { places, id } = homestead;
    const { beds, yaw } = places.garden;
    this.#room = new HomeView(places);
    this.#garden = new GardenView(
      beds.map(({ x, z }) => ({ x, y: world.terrainHeight(x, z), z, yaw })),
    );
    this.#board = new NameBoard(places.nameBoards);
    this.object.name = `dwelling-${id}`;
    this.object.add(this.#room.object, this.#garden.object, this.#board.object);
  }

  /** The name at the gate; null before the first one. */
  get name(): string | null {
    return this.#board.name;
  }

  /** Shows it as it is at a point in simulation time, in seconds. */
  update(time: number, look: DwellingLook): void {
    const seconds = Math.max(time - this.#time, 0);
    this.#time = time;
    const { has, furnished, tried, garden, bed, seed, sleeper, name } = look;
    if (has) this.#room.stock(has);
    this.#room.update(seconds, sleeper);
    this.#room.furnish(furnished, tried, time);
    this.#room.setLight(this.homestead.house.lamp);
    this.#garden.show(garden, bed, seed, time);
    this.#board.show(name);
  }

  /** Leaves out what is too far away to be made out. */
  cull({ position }: Camera): void {
    const { yard } = this.homestead.places;
    const away = Math.hypot(position.x - yard.x, position.z - yard.z);
    this.#room.object.visible = away < SEEN.room;
    this.#garden.object.visible = away < SEEN.yard;
    this.#board.object.visible = away < SEEN.board;
  }

  dispose(): void {
    this.#room.dispose();
    this.#garden.dispose();
    this.#board.dispose();
    this.object.removeFromParent();
  }
}
