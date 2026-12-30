import { Group, type Camera, type Color } from 'three';
import type { Spot } from '../../game/navigation/Spot';
import type { Passerby } from '../../game/systems/Passerby';
import { MakersStage, type MakersSources } from './MakersStage';
import { WalkStage, type WalkSources } from './WalkStage';

export interface LanternFairSources extends MakersSources, WalkSources {
  /** Told who else is about on such an evening, once they have been made up. */
  readonly onJoin: (people: readonly Passerby[]) => void;
}

/** What the colours of somebody at a spot are multiplied by, there under all the lanterns. */
export type GlowAt = (spot: Spot, carries: boolean) => Color | null;

/**
 * Everybody at the fair who has to do with lanterns: the makers on their mat, and the procession.
 * They are made up on the first evening that has a fair, and not before.
 */
export class LanternFair {
  readonly object = new Group();
  readonly #sources: LanternFairSources;
  #makers: MakersStage | null = null;
  #walk: WalkStage | null = null;
  #outlineDistance = 60;

  constructor(sources: LanternFairSources) {
    this.#sources = sources;
    this.object.name = 'lantern-fair';
  }

  /** Those on the mat; null as long as there has been no fair. */
  get makers(): MakersStage | null {
    return this.#makers;
  }

  setOutlineDistance(distance: number): void {
    this.#outlineDistance = distance;
    this.#makers?.setOutlineDistance(distance);
    this.#walk?.setOutlineDistance(distance);
  }

  step(dt: number): void {
    if (this.#sources.night.tonight && !this.#makers) this.#gather();
    this.#makers?.step(dt);
    this.#walk?.step(dt);
  }

  cull(alpha: number, camera: Camera, glow: GlowAt | null = null): void {
    this.#makers?.cull(alpha, camera, glow);
    this.#walk?.cull(alpha, camera, glow);
  }

  describe(info: Record<string, number | string | boolean>): void {
    this.#walk?.describe(info);
  }

  dispose(): void {
    this.#makers?.dispose();
    this.#walk?.dispose();
  }

  #gather(): void {
    const { onJoin } = this.#sources;
    const makers = new MakersStage(this.#sources);
    const walk = new WalkStage(this.#sources);
    [this.#makers, this.#walk] = [makers, walk];
    this.setOutlineDistance(this.#outlineDistance);
    this.object.add(makers.object, walk.object);
    onJoin([...makers.passersby, ...walk.passersby]);
  }
}
