import { Mesh, MeshToonMaterial, Quaternion, Vector3, type Camera } from 'three';
import { SWEEPING_CONFIG as CONFIG } from '../../data/sweeping';
import { createToneRamp } from '../../game/entities/celShading';
import { BROOM_DOWN, createBroom } from '../../game/entities/Folk/broom';
import type { Folk } from '../../game/entities/Folk/Folk';
import type { Tool } from '../../game/entities/Player/HandTools';
import type { Spot } from '../../game/navigation/Spot';
import { LeafSweeping } from '../../game/pastimes/LeafSweeping';
import type { OnPastime } from '../../game/pastimes/Pastime';
import type { Voices } from '../../game/systems/Voices';
import { mergeColoredParts } from '../../utils/mergeColoredParts';
import type { LeafStage } from '../LeafStage';
import type { LifePart } from './LifePart';

/**
 * It stands on the end of its handle, so far below where a hand would hold it, with its twigs up on
 * the trunk, as one puts a broom away; or it lies flat.
 */
const STANDS = { up: 0.4, lean: -0.34 } as const;
const LIES = 0.07;
const SEEN = 60;
const DOWN = new Vector3(0, -1, 0);
const UP = new Vector3(0, 1, 0);
const ASIDE = new Vector3(1, 0, 0);

export interface SweepStageSources {
  readonly place: Spot & { readonly yaw: number };
  readonly leaves: LeafStage;
  /** Whoever sweeps there for a living. */
  readonly sweepers: readonly Folk[];
  readonly floorAt: (x: number, z: number) => number;
  readonly player: Spot;
  readonly asleep: () => boolean;
  readonly voices: Voices;
  readonly emit: OnPastime;
}

/** Quét lá đa, in a scene: the second broom of the pagoda, and the novice who is glad of it. */
export class SweepStage implements LifePart {
  readonly pastimes: readonly [LeafSweeping];
  readonly object: Mesh;
  readonly #sources: SweepStageSources;
  readonly #tones = createToneRamp();
  readonly #upright = new Quaternion().setFromUnitVectors(BROOM_DOWN, DOWN);
  readonly #turn = new Quaternion();

  constructor(sources: SweepStageSources) {
    this.#sources = sources;
    const { place, leaves, asleep, emit } = sources;
    this.pastimes = [
      new LeafSweeping({
        ...{ place, heap: leaves.heap, closed: asleep },
        brought: () => leaves.brought,
        emit: (event, id) => {
          if (event === 'done') this.#thank();
          emit(event, id);
        },
      }),
    ];
    this.object = new Mesh(
      mergeColoredParts(createBroom()),
      new MeshToonMaterial({ vertexColors: true, gradientMap: this.#tones }),
    );
    this.object.name = 'second-broom';
    this.object.castShadow = true;
  }

  get tool(): Tool | null {
    return this.pastimes[0].active ? 'broom' : null;
  }

  /** The clock by which the player's broom goes; null without one. */
  get sweeping(): number | null {
    return this.pastimes[0].sweeping;
  }

  step(): void {
    // The leaves are moved with all the others.
    this.#sources.leaves.sweeping = this.sweeping;
  }

  update(): void {
    const { rest } = this.pastimes[0];
    this.object.visible = rest !== null;
    if (!rest) return;
    const { position, quaternion } = this.object;
    const floor = this.#sources.floorAt(rest.x, rest.z);
    position.set(rest.x, floor + (rest.leans ? STANDS.up : LIES), rest.z);
    // Its twigs lean over towards the trunk, or it lies with them ahead.
    const tilt = rest.leans ? Math.PI + STANDS.lean : -Math.PI / 2;
    quaternion.setFromAxisAngle(UP, rest.yaw);
    quaternion.multiply(this.#turn.setFromAxisAngle(ASIDE, tilt)).multiply(this.#upright);
  }

  cull(camera: Camera): void {
    this.object.visible &&= camera.position.distanceTo(this.object.position) < SEEN;
  }

  describe(info: Record<string, number | string | boolean>): void {
    info['sweep.brought'] = this.#sources.leaves.brought;
    info['sweep.held'] = this.pastimes[0].active;
  }

  reset(): void {
    // The broom goes back to the trunk by itself.
  }

  dispose(): void {
    this.#tones.dispose();
  }

  /** The novice waves, and says so. */
  #thank(): void {
    const { sweepers, leaves, voices, player } = this.#sources;
    const { heap } = leaves;
    const novice = sweepers.find(
      ({ x, z, atWork }) => atWork && Math.hypot(x - heap.x, z - heap.z) < CONFIG.novice,
    );
    if (!novice) return;
    novice.hail(player.x, player.z);
    voices.say({ who: 'tieu', line: 'swept', tone: 'kind' }, CONFIG.thanks);
  }
}
