import {
  BackSide,
  Color,
  DoubleSide,
  Group,
  InstancedMesh,
  MathUtils,
  Mesh,
  MeshBasicMaterial,
  MeshToonMaterial,
  Object3D,
  Vector3,
  type DataTexture,
} from 'three';
import { PLAYER_COLORS } from '../../../data/playerColors';
import { mergeColoredParts } from '../../../utils/mergeColoredParts';
import type { LionTroupe } from '../../pastimes/tet/LionTroupe';
import { BODY_ORDER, CONTOUR_ORDER, createContour } from '../celShading';
import { LionLegs, type Stance } from './LionLegs';
import { LionCloth, LOCKS, LOCKS_ACROSS } from './lionCloth';
import { EAR, earParts, headParts, JAW, jawParts, LIDS, lidParts, tuft } from './lionHead';

const { lerp } = MathUtils;
const CONTOUR = 0.012;
/** How high the middle of the head is over the ground: as it walks, and by what that changes. */
const HEAD = { stands: 1.1, crouches: 0.44, lifts: 0.74, ahead: 0.27, stoops: 0.16 } as const;
const HIPS = { stands: 0.585, crouches: 0.19, lifts: 0.6 } as const;
/** The ridge of the back over the hind legs. */
const RUMP = { stands: 0.98, crouches: 0.24, behind: 0.2 } as const;
const HEM = 0.36;
/** Steps to a meter, in radians. */
const STRIDE = 5.4;

/**
 * The lion of the troupe: a painted head with eyes that blink and a mouth that claps, the cloth
 * behind it, and the four legs of the two who are in it.
 */
export class LionView {
  readonly object = new Group();
  readonly #troupe: LionTroupe;
  readonly #floorAt: (x: number, z: number) => number;
  readonly #head = new Group();
  readonly #jaw: Mesh;
  readonly #lids: Mesh;
  readonly #ears: readonly Mesh[];
  readonly #contour: Mesh;
  readonly #cloth = new LionCloth();
  readonly #fur: InstancedMesh;
  readonly #legs: LionLegs;
  readonly #tail: Mesh;
  readonly #lock = new Object3D();
  readonly #neck = { at: new Vector3(), out: new Vector3() };
  readonly #rump = { at: new Vector3(), out: new Vector3() };
  readonly #stance: Stance = {
    ...{ x: 0, z: 0, yaw: 0, floor: 0, hips: 0.58, soles: 0 },
    ...{ phase: 0, step: 0, broad: 1 },
  };
  readonly #toward = new Vector3();
  /** How far through a step the feet are, and how large it is. */
  #phase = 0;
  #step = 0;
  #trod = 0;

  constructor(troupe: LionTroupe, tones: DataTexture, floorAt: (x: number, z: number) => number) {
    this.#troupe = troupe;
    this.#floorAt = floorAt;
    const paint = new MeshToonMaterial({ vertexColors: true, gradientMap: tones });
    const cloth = new MeshToonMaterial({
      ...{ vertexColors: true, gradientMap: tones, side: DoubleSide },
    });
    const mesh = (parts: ReturnType<typeof headParts>): Mesh => {
      const made = new Mesh(mergeColoredParts(parts), paint);
      made.castShadow = true;
      made.renderOrder = BODY_ORDER;
      return made;
    };
    const skull = mesh(headParts());
    this.#contour = new Mesh(
      createContour(skull.geometry, CONTOUR),
      new MeshBasicMaterial({ color: PLAYER_COLORS.contour, side: BackSide, depthWrite: false }),
    );
    this.#contour.renderOrder = CONTOUR_ORDER;
    this.#jaw = mesh(jawParts());
    this.#jaw.position.set(0, JAW.y, JAW.z);
    this.#lids = mesh(lidParts());
    this.#lids.position.set(0, LIDS.y, LIDS.z);
    this.#ears = [1, -1].map((side) => {
      const ear = mesh(earParts());
      ear.position.set(EAR.x * side, EAR.y, EAR.z);
      ear.rotation.order = 'ZYX';
      ear.rotation.y = side === 1 ? 0 : Math.PI;
      return ear;
    });
    this.#head.rotation.order = 'YXZ';
    this.#head.add(this.#contour, skull, this.#jaw, this.#lids, ...this.#ears);
    const back = new Mesh(this.#cloth.geometry, cloth);
    back.frustumCulled = false;
    back.castShadow = true;
    back.renderOrder = BODY_ORDER;
    this.#fur = new InstancedMesh(
      mergeColoredParts(tuft([0, 0, 0], [0, 0.1, -0.055], 0.03, '#FFFFFF')),
      paint,
      LOCKS,
    );
    this.#fur.frustumCulled = false;
    const [white, gold] = [new Color('#FFF6E4'), new Color('#FFC52E')];
    for (let index = 0; index < LOCKS; index += 1)
      this.#fur.setColorAt(index, Math.floor(index / LOCKS_ACROSS) % 2 === 0 ? white : gold);
    this.#legs = new LionLegs(paint);
    this.#tail = mesh(
      Array.from({ length: 9 }, (_, index) => {
        const angle = (index / 9) * Math.PI * 2;
        const out = index === 0 ? 0 : 0.07;
        return tuft(
          [Math.cos(angle) * out * 0.4, 0, Math.sin(angle) * out * 0.4],
          [Math.cos(angle) * out, 0.36 - (index % 3) * 0.05, 0.13 + Math.sin(angle) * out],
          0.034,
          index % 2 === 0 ? '#FFF6E4' : '#FFC52E',
        );
      }).flat(),
    );
    this.#tail.rotation.order = 'YXZ';
    this.object.name = 'lion';
    this.object.add(this.#head, back, this.#fur, this.#tail, this.#legs.thighs, this.#legs.shins);
  }

  setDetail(outline: boolean, shadow: boolean): void {
    this.#contour.visible = outline;
    this.object.traverse((child) => {
      if (child instanceof Mesh && child !== this.#contour && child !== this.#fur)
        child.castShadow = shadow;
    });
  }

  /** The feet of the two go on, for a step of play. */
  step(dt: number): void {
    const { trod, moves } = this.#troupe;
    const gone = trod - this.#trod;
    this.#trod = trod;
    const pace = gone / dt;
    this.#phase += gone * STRIDE + (pace < 0.3 ? moves.trample * dt * 7.5 : 0);
    const size = Math.max(Math.min(pace / 1.1, 1.25), moves.trample * 0.55);
    this.#step = MathUtils.damp(this.#step, size, 10, dt);
  }

  update(alpha: number, time: number): void {
    const { front, rear, moves } = this.#troupe;
    const [x, z] = [lerp(front.previousX, front.x, alpha), lerp(front.previousZ, front.z, alpha)];
    const [rearX, rearZ] = [
      lerp(rear.previousX, rear.x, alpha),
      lerp(rear.previousZ, rear.z, alpha),
    ];
    const yaw = Math.atan2(rearX - x, rearZ - z);
    const [sinYaw, cosYaw] = [Math.sin(yaw), Math.cos(yaw)];
    const { crouch, lift } = moves;
    const floor = this.#floorAt(x, z);
    const back = this.#floorAt(rearX, rearZ);
    const bounce = Math.abs(Math.sin(this.#phase)) * 0.045 * this.#step;

    const head = this.#head;
    const ahead = HEAD.ahead + crouch * HEAD.stoops;
    head.position.set(
      x - sinYaw * ahead,
      floor + HEAD.stands - crouch * HEAD.crouches + lift * HEAD.lifts + bounce,
      z - cosYaw * ahead,
    );
    head.rotation.set(moves.nod, yaw + moves.turn, moves.roll);
    this.#jaw.rotation.x = -0.05 - moves.mouth * 0.62;
    // Open, the lids lie back behind the eyes; shut, they come down over the front of them.
    this.#lids.rotation.x = lerp(1.05, -0.32, moves.lid);
    this.#ears.forEach((ear, index) => {
      const flap = Math.sin(time * 6.5 + index * 2.4) * 0.14 + moves.mouth * 0.3;
      ear.rotation.z = (index === 0 ? 1 : -1) * (0.42 + flap);
    });
    head.updateMatrixWorld();

    const { at, out } = this.#neck;
    head.localToWorld(at.set(0, 0.24, 0.2));
    // Down from the head, and back.
    out.set(sinYaw, 0.1 - lift * 0.7 + moves.nod * 0.3, cosYaw).normalize();
    this.#rump.at.set(
      rearX + sinYaw * RUMP.behind,
      back + RUMP.stands - crouch * RUMP.crouches + bounce * 0.7,
      rearZ + cosYaw * RUMP.behind,
    );
    this.#rump.out.set(-sinYaw, 0.22, -cosYaw).normalize();
    this.#cloth.hang(this.#neck, this.#rump, Math.min(floor, back), HEM + lift * 0.16, time);
    this.#furnish(time);

    this.#tail.position.copy(this.#rump.at).addScaledVector(this.#rump.out, 0.03);
    this.#tail.position.y -= 0.05;
    this.#tail.rotation.set(0.35, yaw + Math.sin(time * 9) * 0.5, Math.sin(time * 9) * 0.35);

    const stance = this.#stance;
    Object.assign(stance, { x, z, yaw, floor });
    stance.hips = HIPS.stands - crouch * HIPS.crouches + lift * HIPS.lifts + bounce * 0.4;
    stance.soles = lift * (HIPS.lifts + 0.1);
    [stance.phase, stance.step] = [this.#phase, this.#step * (1 - lift * 0.4)];
    stance.broad = 1 + crouch * 0.5;
    this.#legs.stand(0, stance);
    Object.assign(stance, { x: rearX, z: rearZ, floor: back, soles: 0 });
    stance.hips = HIPS.stands - Math.max(crouch, lift * 0.75) * HIPS.crouches;
    [stance.phase, stance.step] = [this.#phase + 1.7, this.#step * (1 - lift)];
    stance.broad = 1 + Math.max(crouch, lift) * 0.6;
    this.#legs.stand(1, stance);
  }

  /** The locks of fur along the seams, which stir as it moves. */
  #furnish(time: number): void {
    const lock = this.#lock;
    this.#cloth.locks.forEach(({ at, out }, index) => {
      lock.position.copy(at);
      // They lie back a little, and those on the sides hang.
      lock.up.set(0, 1, 0);
      this.#toward.copy(out);
      this.#toward.y += Math.sin(time * 7 + index) * 0.12 - (1 - Math.abs(out.y)) * 0.55;
      lock.quaternion.setFromUnitVectors(UP, this.#toward.normalize());
      lock.updateMatrix();
      this.#fur.setMatrixAt(index, lock.matrix);
    });
    this.#fur.instanceMatrix.needsUpdate = true;
  }
}

const UP = new Vector3(0, 1, 0);
