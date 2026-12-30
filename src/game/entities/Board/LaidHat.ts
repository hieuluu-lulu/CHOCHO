import { DoubleSide, Mesh, MeshToonMaterial, type Color, type DataTexture } from 'three';
import type { OutfitId } from '../../../data/outfits';
import type { Stool } from '../../pastimes/mandarin/boardPlan';
import { createLaidHat } from '../Home/homeModels';

/** It lies so far to the left of whoever sits there, and a little behind them. */
const ASIDE = 0.68;
const BEHIND = 0.12;
/** Paving lies this high over the ground. */
const PAVING = 0.02;

/** The hat of whoever plays: on the ground beside their stool, so that the board can be seen. */
export class LaidHat {
  readonly object: Mesh;
  readonly #material: MeshToonMaterial;
  #outfit: OutfitId | null = null;

  constructor(tones: DataTexture) {
    this.#material = new MeshToonMaterial({
      vertexColors: true,
      gradientMap: tones,
      side: DoubleSide,
    });
    this.object = new Mesh(undefined, this.#material);
    this.object.name = 'laid-hat';
    this.object.castShadow = true;
    this.object.visible = false;
  }

  /** Shows it beside a stool in the colours of an outfit; not at all without a stool. */
  update(stool: Stool | null, outfit: OutfitId): void {
    this.object.visible = stool !== null;
    if (!stool) return;
    const [sin, cos] = [Math.sin(stool.yaw), Math.cos(stool.yaw)];
    this.object.position.set(
      stool.x - ASIDE * cos + BEHIND * sin,
      PAVING,
      stool.z + ASIDE * sin + BEHIND * cos,
    );
    if (outfit === this.#outfit) return;
    this.#outfit = outfit;
    this.object.geometry.dispose();
    this.object.geometry = createLaidHat(outfit);
  }

  /** What its colours are multiplied by: the light in which it lies. */
  setLight(light: Color): void {
    this.#material.color.copy(light);
  }

  dispose(): void {
    this.object.geometry.dispose();
    this.#material.dispose();
  }
}
