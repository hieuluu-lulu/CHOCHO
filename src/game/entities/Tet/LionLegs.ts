import { InstancedMesh, MathUtils, Object3D, SphereGeometry, type Material } from 'three';
import { mergeColoredParts, type ColoredPart } from '../../../utils/mergeColoredParts';
import { turned } from '../../world/kit/shapes';
import { tuft } from './lionHead';

/** Hip to knee, and knee to sole. */
const THIGH = 0.31;
const SHIN = 0.33;
/** The feet of one of them stand this far apart, to either side of the middle. */
const APART = 0.15;
const LEGS = 4;
const RED = '#DB2A20';
const GOLD = '#FFC52E';
const WHITE = '#FFF6E4';

function thighParts(): ColoredPart[] {
  return [
    {
      geometry: turned(
        [
          [0.095, -THIGH - 0.03],
          [0.12, -THIGH * 0.6],
          [0.125, -0.05],
          [0.08, 0.05],
        ],
        12,
      ),
      color: RED,
    },
  ];
}

/** Trousers that are sewn over and over with rings of fur, and a shoe that is a paw. */
function shinParts(): ColoredPart[] {
  const parts: ColoredPart[] = [
    {
      geometry: turned(
        [
          [0.07, -SHIN + 0.07],
          [0.105, -SHIN * 0.5],
          [0.1, 0.04],
        ],
        12,
      ),
      color: RED,
    },
    {
      geometry: new SphereGeometry(1, 16, 10, 0, Math.PI * 2, 0, Math.PI * 0.62)
        .scale(0.085, 0.085, 0.135)
        .translate(0, -SHIN + 0.034, -0.045),
      color: GOLD,
    },
    {
      geometry: new SphereGeometry(1, 16, 6).scale(0.088, 0.022, 0.138),
      color: WHITE,
      ...{ y: -SHIN + 0.02, z: -0.045 },
    },
  ];
  for (const side of [-1, 0, 1])
    parts.push({
      geometry: new SphereGeometry(0.03, 8, 6),
      color: WHITE,
      ...{ x: side * 0.045, y: -SHIN + 0.036, z: -0.165 + Math.abs(side) * 0.018 },
    });
  for (const [row, y, color] of [
    [0, 0.02, WHITE],
    [1, -0.075, GOLD],
    [2, -0.165, WHITE],
  ] as const)
    for (let index = 0; index < 11; index += 1) {
      const angle = ((index + row * 0.5) / 11) * Math.PI * 2;
      const [x, z] = [Math.cos(angle), Math.sin(angle)];
      parts.push(...tuft([x * 0.088, y, z * 0.088], [x * 0.042, -0.085, z * 0.042], 0.024, color));
    }
  return parts;
}

/** Where a pair of legs is: the hips over the ground, and how they step. */
export interface Stance {
  x: number;
  z: number;
  yaw: number;
  /** Height of the ground, of the hips over it, and of the soles, for whoever is lifted up. */
  floor: number;
  hips: number;
  soles: number;
  /** How far through a step they are, in radians, and how large it is, 0 to 1. */
  phase: number;
  step: number;
  /** How far apart the feet are put, 1 for just standing there. */
  broad: number;
}

/** The four legs of the lion: those of the one in front, and of the one behind. */
export class LionLegs {
  readonly thighs: InstancedMesh;
  readonly shins: InstancedMesh;
  readonly #pose = new Object3D();

  constructor(paint: Material) {
    this.thighs = new InstancedMesh(mergeColoredParts(thighParts()), paint, LEGS);
    this.shins = new InstancedMesh(mergeColoredParts(shinParts()), paint, LEGS);
    this.#pose.rotation.order = 'YXZ';
    for (const mesh of [this.thighs, this.shins]) {
      mesh.frustumCulled = false;
      mesh.castShadow = true;
    }
  }

  /** `pair` is 0 for the one in front, and 1 for the one behind. */
  stand(pair: 0 | 1, stance: Readonly<Stance>): void {
    const { x, z, yaw, floor, hips, soles, phase, step, broad } = stance;
    const [sinYaw, cosYaw] = [Math.sin(yaw), Math.cos(yaw)];
    for (const side of [0, 1] as const) {
      const out = (side === 0 ? -1 : 1) * APART;
      const at = phase + side * Math.PI;
      const ahead = Math.cos(at) * 0.17 * step;
      const raised = Math.max(Math.sin(at), 0) * 0.13 * step;
      const down = MathUtils.clamp(hips - soles - raised, 0.2, THIGH + SHIN - 0.004);
      // Bends the leg so that its sole gets there: the knee points ahead.
      const reach = Math.min(Math.hypot(down, ahead), THIGH + SHIN - 0.003);
      const aim = Math.atan2(ahead, down);
      const inner = Math.acos((THIGH ** 2 + reach ** 2 - SHIN ** 2) / (2 * THIGH * reach));
      const swing = aim + inner;
      const bend = Math.PI - Math.acos((THIGH ** 2 + SHIN ** 2 - reach ** 2) / (2 * THIGH * SHIN));
      const [hipX, hipZ] = [x + cosYaw * out * broad, z - sinYaw * out * broad];
      const index = pair * 2 + side;
      const pose = this.#pose;
      pose.position.set(hipX, floor + hips, hipZ);
      pose.rotation.set(swing, yaw, 0);
      pose.updateMatrix();
      this.thighs.setMatrixAt(index, pose.matrix);
      const knee = Math.sin(swing) * THIGH;
      pose.position.set(
        hipX - sinYaw * knee,
        floor + hips - Math.cos(swing) * THIGH,
        hipZ - cosYaw * knee,
      );
      pose.rotation.set(swing - bend, yaw, 0);
      pose.updateMatrix();
      this.shins.setMatrixAt(index, pose.matrix);
    }
    this.thighs.instanceMatrix.needsUpdate = true;
    this.shins.instanceMatrix.needsUpdate = true;
  }
}
