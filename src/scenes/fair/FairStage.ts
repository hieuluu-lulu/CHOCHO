import { Group, type Camera, type Color } from 'three';
import { FairCrowd } from '../../game/pastimes/fair/FairCrowd';
import type { FairPlace } from '../../game/pastimes/fair/FairPlace';
import type { Spot } from '../../game/navigation/Spot';
import type { WaysHome } from '../../game/pastimes/group/Homegoers';
import type { CollisionWorld } from '../../game/physics/CollisionWorld';
import type { FairNight } from '../../game/systems/FairNight';
import type { Hush } from '../../game/systems/Hush';
import type { Passerby } from '../../game/systems/Passerby';
import type { AreaFair } from '../../game/world/Area';
import type { Beat } from '../../game/pastimes/tet/drumTune';
import { FairFolk } from './FairFolk';
import { FairGrounds } from './FairGrounds';
import { FairLight } from './FairLight';
import { Unwatched } from './Unwatched';
import { LanternFair } from './LanternFair';

export interface FairSources {
  readonly place: FairPlace;
  /** Builds what is put up for it; null where nothing is. */
  readonly raise: AreaFair['raise'] | null;
  readonly world: CollisionWorld;
  readonly hush: Hush;
  readonly ways: WaysHome | null;
  readonly night: FairNight;
  /** Told who else is about on such an evening, once: they hear the bell of a bicycle as well. */
  readonly onJoin: (people: readonly Passerby[]) => void;
  /** The player, their bicycle, and whoever else plays here: the procession steps round them. */
  readonly player: Spot;
  readonly bicycle: Spot | null;
  readonly fellows: () => readonly { readonly feet: Spot }[];
  /** The drum of the procession: what is struck, where, and how hard. */
  readonly onBeat: (what: Beat, spot: Spot, loud: number) => void;
}

/**
 * Đêm hội in a scene: what is put up for it, and who comes out of the houses to sell something or
 * to look on. By day, and on other evenings, there is nothing of it but the ground; and nobody is
 * made up before the first fair that the player lives to see.
 */
export class FairStage {
  readonly object = new Group();
  readonly #sources: FairSources;
  readonly #grounds: FairGrounds;
  readonly #unwatched: Unwatched;
  /** Those who make lanterns on the mat, and the procession with them. */
  readonly lanterns: LanternFair;
  readonly #light: FairLight;
  #crowd: FairCrowd | null = null;
  #folk: FairFolk | null = null;
  #outlineDistance = 60;
  /** Whether anybody of them is out of doors. */
  #about = false;

  constructor(sources: FairSources) {
    this.#sources = sources;
    this.#grounds = new FairGrounds(sources.raise, sources.world);
    this.#unwatched = new Unwatched(sources.place.ground);
    this.#light = new FairLight(sources.place.ground);
    this.object.name = 'fair';
    this.lanterns = new LanternFair(sources);
    this.object.add(this.#grounds.object, this.lanterns.object);
  }

  setDusk(dusk: number): void {
    this.#grounds.setDusk(dusk);
    this.#light.setDusk(dusk);
  }

  setOutlineDistance(distance: number): void {
    this.#outlineDistance = distance;
    this.#folk?.setOutlineDistance(distance);
    this.lanterns.setOutlineDistance(distance);
  }

  /** What the colours of somebody there are multiplied by, under the lanterns; null elsewhere. */
  lightAt(spot: Spot): Color | null {
    return this.#sources.night.tonight ? this.#light.at(spot) : null;
  }

  /** Somebody has won, or anh Hiệu has sung something funny: everybody who looks on claps. */
  applaud(): void {
    this.#crowd?.applaud();
  }

  step(dt: number): void {
    const { night } = this.#sources;
    // Nobody sees how it is put up, or cleared away; but once people come it has to be there.
    if (this.#unwatched.now || night.out) this.#grounds.up = night.tonight;
    this.lanterns.step(dt);
    if (night.tonight) this.#gather();
    if (!this.#crowd || (!night.tonight && !this.#about)) return;
    this.#crowd.step(dt);
    const about = this.#crowd.goers.anybody;
    if (about) this.#folk?.step(dt);
    else if (this.#about) this.#folk?.leave();
    this.#about = about;
  }

  cull(alpha: number, time: number, camera: Camera): void {
    this.#unwatched.look(camera);
    this.#grounds.cull(time, camera);
    if (this.#about) this.#folk?.cull(alpha, camera, this.#light);
    this.lanterns.cull(alpha, camera, (spot, carries) => this.#light.at(spot, carries));
  }

  describe(info: Record<string, number | string | boolean>): void {
    this.#sources.night.describe(info);
    this.#crowd?.describe(info);
    this.lanterns.describe(info);
  }

  dispose(): void {
    this.#grounds.dispose();
    this.#folk?.dispose();
    this.lanterns.dispose();
  }

  /** Those who come to a fair are made up on the first day that has one. */
  #gather(): void {
    if (this.#crowd) return;
    const { place, world, night, hush, ways, onJoin } = this.#sources;
    this.#crowd = new FairCrowd({ place, world, night, hush, ways });
    this.#folk = new FairFolk(this.#crowd, world, place.ground);
    this.#folk.setOutlineDistance(this.#outlineDistance);
    this.#folk.object.visible = false;
    this.object.add(this.#folk.object);
    onJoin(this.#folk.passersby);
  }
}
