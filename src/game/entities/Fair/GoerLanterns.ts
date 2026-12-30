import {
  BufferAttribute,
  BufferGeometry,
  Color,
  DynamicDrawUsage,
  Group,
  InstancedMesh,
  Matrix4,
  MeshBasicMaterial,
  Points,
  Quaternion,
  Vector3,
} from 'three';
import { mergeColoredParts } from '../../../utils/mergeColoredParts';
import { tube } from '../../world/kit/shapes';
import { HAND_DROP } from '../Player/playerRig';
import { CandleLight, LANTERN_DROP, lanternParts } from '../Story/lanternModels';

/** The stick from which a lantern hangs: how far it is ahead of the fist, and above it. */
const STICK = { ahead: 0.36, up: 0.1, back: 0.07 } as const;
/** Where the fist of a grown-up is who carries one, and how high the stick ends. */
const FIST = { left: 0.27, ahead: 0.3, up: 0.84 } as const;
/** On the ground a lantern stands on its lower rim, and the stick leans on it. */
const STANDS = 0.45;
/** How large the light in the air is, and the one on the ground. */
const GLOW = 1.25;
const POOL = 1.9;
/** No two paper lanterns are dyed alike. */
const PAPERS = ['#FFFFFF', '#FFC9B0', '#FFE9A8', '#FFB9C4', '#E9F3B4', '#FFD59E'] as const;

const UP = new Vector3(0, 1, 0);
const ONE = new Vector3(1, 1, 1);

/**
 * Paper lanterns of all who walk to the fair: in the left hand on their way, on the ground before
 * them while they are there. They are painted, and light nothing: that would cost every surface
 * something. Everything is drawn at once, however many there are.
 *
 * Between `begin` and `end` of a frame whoever is seen has theirs hung up, or set down.
 */
export class GoerLanterns {
  readonly object = new Group();
  readonly #light = new CandleLight(GLOW);
  readonly #paper = new MeshBasicMaterial({ vertexColors: true });
  readonly #lanterns: InstancedMesh;
  readonly #sticks: InstancedMesh;
  readonly #pools: InstancedMesh;
  readonly #glow: Points;
  readonly #spots: BufferAttribute;
  readonly #matrix = new Matrix4();
  readonly #turn = new Quaternion();
  readonly #swing = new Quaternion();
  readonly #fist = new Vector3();
  readonly #top = new Vector3();
  readonly #end = new Vector3();
  readonly #along = new Vector3();
  readonly #sideways = new Vector3(1, 0, 0);
  readonly #size = new Vector3();
  readonly #tints: readonly Color[] = PAPERS.map((paper) => new Color(paper));
  readonly #most: number;
  #count = 0;

  constructor(most: number) {
    this.#most = most;
    this.object.name = 'goer-lanterns';
    this.#lanterns = new InstancedMesh(mergeColoredParts(lanternParts(true)), this.#paper, most);
    this.#sticks = new InstancedMesh(
      mergeColoredParts([{ geometry: tube([0, 0, 0], [0, 1, 0], 0.011, 5), color: '#A97A3C' }]),
      this.#paper,
      most,
    );
    this.#pools = new InstancedMesh(CandleLight.disc(POOL), this.#light.pool, most);
    this.#spots = new BufferAttribute(new Float32Array(most * 3), 3).setUsage(DynamicDrawUsage);
    this.#glow = new Points(
      new BufferGeometry().setAttribute('position', this.#spots),
      this.#light.air,
    );
    for (const mesh of [this.#lanterns, this.#sticks, this.#pools]) {
      mesh.instanceMatrix.setUsage(DynamicDrawUsage);
      mesh.count = 0;
    }
    for (const drawn of [this.#lanterns, this.#sticks, this.#pools, this.#glow]) {
      // They are all over the village, and move all the time.
      drawn.frustumCulled = false;
      this.object.add(drawn);
    }
    this.object.visible = false;
  }

  begin(): void {
    this.#count = 0;
  }

  /**
   * The same for somebody at a spot who is too far away to be drawn, or not in the picture: about
   * where their hand would be.
   */
  hangAt(who: number, x: number, floor: number, z: number, yaw: number): void {
    const { left, ahead, up } = FIST;
    const [sin, cos] = [Math.sin(yaw), Math.cos(yaw)];
    const reach = ahead + STICK.ahead;
    const top = this.#top.set(
      x - cos * left - sin * reach,
      floor + up,
      z + sin * left - cos * reach,
    );
    const end = this.#end.set(
      top.x + sin * STICK.ahead,
      floor + up - STICK.up,
      top.z + cos * STICK.ahead,
    );
    this.#add(who, top, end, this.#turn.setFromAxisAngle(UP, yaw), floor);
  }

  /**
   * In the left hand of somebody: `forearm` is where that is, `yaw` how they face, `floor` what
   * they walk on, and `sway` how far it swings with their steps.
   */
  hang(who: number, forearm: Matrix4, yaw: number, floor: number, sway: number): void {
    const { ahead, up, back } = STICK;
    const fist = this.#fist.set(0, -HAND_DROP, 0).applyMatrix4(forearm);
    const [sin, cos] = [Math.sin(yaw), Math.cos(yaw)];
    const top = this.#top.set(fist.x - sin * ahead, fist.y + up, fist.z - cos * ahead);
    const end = this.#end.set(fist.x + sin * back, fist.y - up * 0.2, fist.z + cos * back);
    this.#turn.setFromAxisAngle(UP, yaw);
    this.#swing.setFromAxisAngle(this.#sideways, sway);
    this.#add(who, top, end, this.#turn.multiply(this.#swing), floor);
  }

  /** On the ground, at a spot. */
  stand(who: number, x: number, floor: number, z: number, yaw: number): void {
    const top = this.#top.set(x, floor + STANDS, z);
    const [sin, cos] = [Math.sin(yaw + 0.7), Math.cos(yaw + 0.7)];
    const end = this.#end.set(x + sin * 0.3, floor + 0.02, z + cos * 0.3);
    this.#add(who, top, end, this.#turn.setFromAxisAngle(UP, yaw), floor);
  }

  end(): void {
    const count = this.#count;
    this.object.visible = count > 0;
    for (const mesh of [this.#lanterns, this.#sticks, this.#pools]) {
      mesh.count = count;
      mesh.instanceMatrix.needsUpdate = true;
    }
    if (this.#lanterns.instanceColor) this.#lanterns.instanceColor.needsUpdate = true;
    this.#glow.geometry.setDrawRange(0, count);
    this.#spots.needsUpdate = true;
  }

  dispose(): void {
    for (const mesh of [this.#lanterns, this.#sticks, this.#pools]) {
      mesh.geometry.dispose();
      mesh.dispose();
    }
    this.#glow.geometry.dispose();
    this.#paper.dispose();
    this.#light.dispose();
  }

  #add(who: number, top: Vector3, end: Vector3, turn: Quaternion, floor: number): void {
    const index = this.#count;
    if (index >= this.#most) return;
    this.#count += 1;
    const tint = this.#tints[who % this.#tints.length];
    if (tint) this.#lanterns.setColorAt(index, tint);
    this.#lanterns.setMatrixAt(index, this.#matrix.compose(top, turn, ONE));
    // The candle is in the middle of it, wherever that has swung to.
    const candle = this.#along.set(0, -LANTERN_DROP, 0).applyQuaternion(turn).add(top);
    this.#spots.setXYZ(index, candle.x, candle.y, candle.z);
    this.#matrix.makeTranslation(candle.x, floor + 0.05, candle.z);
    this.#pools.setMatrixAt(index, this.#matrix);
    const along = this.#along.copy(top).sub(end);
    const length = along.length();
    turn.setFromUnitVectors(UP, along.divideScalar(length));
    this.#sticks.setMatrixAt(index, this.#matrix.compose(end, turn, this.#size.set(1, length, 1)));
  }
}
