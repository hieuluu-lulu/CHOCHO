import {
  DoubleSide,
  Group,
  MathUtils,
  Mesh,
  MeshToonMaterial,
  Vector3,
  type Object3D,
} from 'three';
import { cageCode, type Cage } from '../../../data/livestock';
import { FIGURE_LOOKS } from '../../../data/figureLooks';
import { mergeColoredParts } from '../../../utils/mergeColoredParts';
import { BODY_ORDER, createToneRamp } from '../celShading';
import { Hands } from '../Figure/Hands';
import { Pendulum } from '../Heist/Pendulum';
import { cagedParts, type Coats } from '../Livestock/cagedAnimals';
import type { PlayerPose } from '../Player/PlayerAnimator';
import { cageBody, cageHandle, cageLid, CAGE_SHAPE } from './cageModel';

/** The lid falls back this far, and the bail lies down on the other side, in radians. */
const OPEN = 2.05;
const FOLDED = 1.36;
/** On a bicycle it stands in the basket before the handlebar: so far above its bottom. */
const IN_BASKET = 0.07;
/** Whoever sits in it steps from one leg to the other: how far it rocks, and how fast. */
const ROCKS = { angle: 0.035, rate: 5.3 } as const;
/** It turns towards where its owner looks: so quickly, per second. */
const TURNS = 9;

/**
 * The bamboo cage in which animals are carried home: it hangs from the left hand and swings, stands
 * in the basket of a bicycle, or on the ground with its lid open.
 */
export class HandCage {
  readonly object = new Group();
  readonly #tones = createToneRamp();
  readonly #material = new MeshToonMaterial({
    vertexColors: true,
    gradientMap: this.#tones,
    side: DoubleSide,
  });
  readonly #lid: Mesh;
  readonly #handle: Mesh;
  readonly #hands = new Hands(FIGURE_LOOKS.player.scale);
  readonly #string = new Pendulum(CAGE_SHAPE.grip * 0.8);
  readonly #grip = new Vector3();
  readonly #hangs = new Vector3();
  /** Who sits in it, and by which number that was drawn. */
  #inside: Mesh | null = null;
  #code = 0;
  #yaw: number | null = null;
  #time = 0;

  constructor() {
    this.object.name = 'hand-cage';
    this.object.visible = false;
    this.object.rotation.order = 'YXZ';
    this.#lid = this.#mesh('cage-lid', cageLid());
    this.#lid.position.set(0, CAGE_SHAPE.rim, CAGE_SHAPE.neck + 0.012);
    this.#handle = this.#mesh('cage-handle', cageHandle());
    this.#handle.position.y = CAGE_SHAPE.rim;
    this.object.add(this.#mesh('cage-body', cageBody()), this.#lid, this.#handle);
  }

  /** Whoever sits in it; null for an empty one. */
  fill(cage: Cage | null, coats?: Coats): void {
    const code = lookOf(cage, coats);
    if (code === this.#code) return;
    this.#code = code;
    if (this.#inside) {
      this.object.remove(this.#inside);
      this.#inside.geometry.dispose();
      this.#inside = null;
    }
    const parts = cage ? cagedParts(cage, coats) : [];
    if (parts.length === 0) return;
    this.#inside = this.#mesh('cage-inside', parts);
    this.#inside.position.y = CAGE_SHAPE.floor;
    this.object.add(this.#inside);
  }

  /** How far its lid is open, from 0 to 1. */
  set open(open: number) {
    this.#lid.rotation.x = open * OPEN;
    this.#handle.rotation.x = -MathUtils.smoothstep(open, 0, 0.3) * FOLDED;
  }

  /** From the left hand of somebody who is at `feet`, facing `yaw`, in their pose. */
  hang(feet: Readonly<Vector3>, yaw: number, pose: PlayerPose, time: number): void {
    const { object } = this.#hands;
    object.position.copy(feet);
    object.rotation.y = yaw;
    this.#hands.take(pose);
    this.dangle(this.#hands.at(-1, this.#grip), yaw, time);
  }

  /** From a point in somebody's hand: it swings behind it, and turns after them. */
  dangle(grip: Readonly<Vector3>, yaw: number, time: number): void {
    const seconds = MathUtils.clamp(time - this.#time, 0, 0.1);
    // Whoever has not carried it for a while did not swing it either.
    if (time - this.#time > 0.5 || this.#yaw === null) {
      this.#string.still();
      this.#yaw = yaw;
    }
    this.#time = time;
    this.#grip.copy(grip);
    this.#string.update(seconds, this.#grip);
    const turn = MathUtils.euclideanModulo(yaw - this.#yaw + Math.PI, Math.PI * 2) - Math.PI;
    this.#yaw += turn * (1 - Math.exp(-TURNS * seconds));
    const hangs = this.#hangs.subVectors(this.#string.bob, this.#grip).normalize();
    const { position, rotation } = this.object;
    position.copy(this.#grip).addScaledVector(hangs, CAGE_SHAPE.grip);
    // How far it hangs out of plumb, seen from the way that it is turned: to the back, to the side.
    const [sin, cos] = [Math.sin(this.#yaw), Math.cos(this.#yaw)];
    const back = hangs.x * sin + hangs.z * cos;
    const right = hangs.x * cos - hangs.z * sin;
    const rocks = this.#code === 0 ? 0 : Math.sin(time * ROCKS.rate) * ROCKS.angle;
    rotation.set(-Math.asin(back), this.#yaw, Math.asin(right) + rocks);
    this.open = 0;
  }

  /** In the basket of a bicycle, wherever that has turned to. */
  ride(basket: Object3D): void {
    basket.updateWorldMatrix(true, false);
    const { position, quaternion } = this.object;
    basket.getWorldQuaternion(quaternion);
    basket.localToWorld(position.set(0, IN_BASKET, 0));
    this.#yaw = null;
    this.open = 0;
  }

  /** On the ground, or wherever its floor is. */
  stand(x: number, y: number, z: number, yaw: number): void {
    this.object.position.set(x, y, z);
    this.object.rotation.set(0, yaw, 0);
    this.#yaw = null;
  }

  dispose(): void {
    this.#inside?.geometry.dispose();
    for (const child of this.object.children)
      if (child instanceof Mesh) (child as Mesh).geometry.dispose();
    this.#material.dispose();
    this.#tones.dispose();
  }

  #mesh(name: string, parts: Parameters<typeof mergeColoredParts>[0]): Mesh {
    const mesh = new Mesh(mergeColoredParts(parts), this.#material);
    mesh.name = name;
    mesh.castShadow = true;
    mesh.renderOrder = BODY_ORDER;
    return mesh;
  }
}

/** Another number for everything that a cage and those in it can look like; 0 for an empty one. */
export function lookOf(cage: Cage | null, coats: Coats = []): number {
  let code = cageCode(cage);
  if (cage && code > 0)
    for (let slot = 0; slot < cage.count; slot += 1) code = code * 8 + (coats[slot] ?? 7);
  return code;
}
