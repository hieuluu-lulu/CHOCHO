import { Group, type DataTexture, type MeshToonMaterial } from 'three';
import type { YardDeed } from '../../game/entities/Player/StockGestures';
import type { StockBody, StockShape } from '../../game/entities/Livestock/StockBody';
import { StockMeshes } from '../../game/entities/Livestock/StockMeshes';
import { createStockMaterial } from '../../game/entities/Livestock/stockMaterial';
import { DeedEffects } from '../../game/entities/Stock/DeedEffects';
import { Scatter } from '../../game/entities/Stock/Scatter';
import { ViewCuller } from '../../game/rendering/ViewCuller';
import { WorldBuilder } from '../../game/world/WorldBuilder';
import { createRandom } from '../../utils/createRandom';
import { watcher } from './actors';
import type { Kit } from './kit';
import { disposeShapes, type StudioModel } from './model';

/** Hens, ducks and pigs of the back yards on the stage, by themselves or around somebody. */

/** What goes on while one of them is looked at. */
export interface Moment {
  /** For how many seconds it has been on. */
  readonly time: number;
  /** What somebody does with it just now, and how far that is, from 0 to 1. */
  readonly deed: YardDeed | null;
  readonly at: number;
  /** How far whoever does it has bent down. */
  readonly lean: number;
}

export interface Beast {
  readonly body: StockBody;
  /** One step of whatever it does; it stands there if left out. */
  readonly act?: (now: Moment, dt: number) => void;
}

/** They blink, breathe and flap at times of their own. */
const APART = 1.7;
/** For so long they have been at it when one first sees them, in seconds. */
const SETTLED = 1.2;
/** Fixes the chance in how dust flies. */
const SEED = 11;

export class Herd {
  readonly object = new Group();
  readonly #beasts: readonly Beast[];
  readonly #material: MeshToonMaterial;
  readonly #meshes = new Map<StockShape, StockMeshes>();
  readonly #culler = new ViewCuller();
  readonly #camera = watcher(5);

  constructor(tones: DataTexture, beasts: readonly Beast[]) {
    this.#beasts = beasts;
    this.#material = createStockMaterial(tones);
    this.object.name = 'herd';
    this.#culler.set(this.#camera);
    for (const { body } of beasts) {
      if (this.#meshes.has(body.shape)) continue;
      const meshes = new StockMeshes(body.shape, this.#material);
      this.#meshes.set(body.shape, meshes);
      this.object.add(meshes.object);
    }
  }

  step(now: Moment, dt: number): void {
    for (const { body, act } of this.#beasts) {
      body.remember();
      act?.(now, dt);
    }
    for (const meshes of this.#meshes.values()) meshes.begin(this.#camera.position, this.#culler);
    this.#beasts.forEach(({ body }, index) => {
      if (body.away) return;
      this.#meshes.get(body.shape)?.add(body, 1, now.time + index * APART);
    });
    for (const meshes of this.#meshes.values()) meshes.end();
  }

  dispose(): void {
    for (const meshes of this.#meshes.values()) meshes.dispose();
    this.#material.dispose();
  }
}

/** Some of them, and whatever stands around them. */
export function herdModel(
  { tones, materials }: Kit,
  beasts: readonly Beast[],
  raise?: (world: WorldBuilder) => void,
  focus?: StudioModel['focus'],
): StudioModel {
  const herd = new Herd(tones, beasts);
  const object = new Group();
  const scatter = new Scatter(createRandom(SEED));
  const effects = new DeedEffects(scatter);
  object.add(herd.object, scatter.object);
  if (raise) {
    const world = new WorldBuilder();
    raise(world);
    object.add(world.build('around', materials));
  }
  let time = 0;
  const step = (dt: number): void => {
    time += dt;
    herd.step({ time, deed: null, at: 0, lean: 0 }, dt);
    for (const { body } of beasts) effects.bathe(body, dt);
    scatter.step(dt);
    scatter.update();
  };
  for (let settling = 0; settling < SETTLED; settling += 1 / 30) step(1 / 30);
  return {
    object,
    ...(focus && { focus }),
    step,
    dispose() {
      herd.dispose();
      scatter.dispose();
      disposeShapes(object);
    },
  };
}
