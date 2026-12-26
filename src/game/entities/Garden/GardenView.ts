import { Group, Mesh, MeshToonMaterial, type BufferGeometry } from 'three';
import type { BedLook, CropId, GardenLook } from '../../../data/garden';
import type { Fixture } from '../../pastimes/HomePlaces';
import { createToneRamp } from '../celShading';
import { createBedGeometry, createCropGeometry } from './cropModels';

/** Watered earth is darker by this much. */
const WET = '#8E8A96';
/** Seed that is only held up shows what it will be, and does not keep still: so much, so often. */
const TRIED = { swell: 0.05, rate: 7 } as const;

interface Bed {
  readonly soil: Mesh;
  readonly plant: Mesh;
  /** What grows there as it is shown now, as one word; empty for nothing. */
  shown: string;
}

/**
 * The vegetable beds in the yard: their earth, dark where it has been watered, and what grows in
 * each as far as it has got. Whoever chooses seed sees over the bed what would come of it.
 */
export class GardenView {
  readonly object = new Group();
  readonly #tones = createToneRamp();
  readonly #dry = new MeshToonMaterial({ vertexColors: true, gradientMap: this.#tones });
  readonly #wet = new MeshToonMaterial({
    vertexColors: true,
    gradientMap: this.#tones,
    color: WET,
  });
  readonly #earth = createBedGeometry();
  /** Every crop at every stage that has been shown so far: the beds share them. */
  readonly #crops = new Map<string, BufferGeometry>();
  readonly #beds: readonly Bed[];

  constructor(beds: readonly Fixture[]) {
    this.object.name = 'garden';
    this.#beds = beds.map(({ x, y, z, yaw }, index) => {
      const soil = new Mesh(this.#earth, this.#dry);
      soil.name = `garden-bed-${String(index)}`;
      const plant = new Mesh(undefined, this.#dry);
      plant.name = `garden-crop-${String(index)}`;
      plant.visible = false;
      for (const mesh of [soil, plant]) {
        mesh.position.set(x, y, z);
        // No two beds grow quite the same way.
        mesh.rotation.y = yaw + (mesh === plant ? (index % 4) * (Math.PI / 2) : 0);
        this.object.add(mesh);
      }
      return { soil, plant, shown: '' };
    });
  }

  /**
   * Shows the beds as they look at a point in time, in seconds. Over the bed for which `seed` is
   * chosen stands what would come of it.
   */
  show(look: GardenLook, bed: number | null, seed: CropId | null, time: number): void {
    this.#beds.forEach((each, index) => {
      const tried = index === bed && seed !== null;
      const grows: BedLook | null = tried
        ? { crop: seed, stage: 'ripe', wet: false }
        : (look[index] ?? null);
      const { soil, plant } = each;
      soil.material = grows?.wet === true ? this.#wet : this.#dry;
      plant.visible = grows !== null;
      plant.scale.setScalar(tried ? 1 + Math.sin(time * TRIED.rate) * TRIED.swell : 1);
      const shown = grows ? `${grows.crop}-${grows.stage}` : '';
      if (shown === each.shown) return;
      each.shown = shown;
      if (grows) plant.geometry = this.#cropOf(grows, shown);
    });
  }

  dispose(): void {
    this.#tones.dispose();
    this.#dry.dispose();
    this.#wet.dispose();
    this.#earth.dispose();
    for (const geometry of this.#crops.values()) geometry.dispose();
  }

  #cropOf({ crop, stage }: BedLook, name: string): BufferGeometry {
    let geometry = this.#crops.get(name);
    if (!geometry) {
      geometry = createCropGeometry(crop, stage);
      this.#crops.set(name, geometry);
    }
    return geometry;
  }
}
