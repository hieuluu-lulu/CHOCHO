import {
  CircleGeometry,
  Color,
  Group,
  IcosahedronGeometry,
  InstancedMesh,
  Matrix4,
  MeshLambertMaterial,
  Quaternion,
  Vector3,
} from 'three';
import { PALETTE } from '../../../data/palette';
import { createRandom } from '../../../utils/createRandom';
import { mergeColoredParts, type ColoredPart } from '../../../utils/mergeColoredParts';
import type { Point3 } from '../../physics/CollisionWorld';
import { BAY, SEA_JETTY } from '../countryside/seaLayout';
import { tube, type Point } from '../kit/shapes';
import type { Coast } from '../terrain/Coast';

const CRABS = {
  count: 70,
  seed: 616,
  /** They live between the last high water and the dry sand, so far in from the still water. */
  inland: { least: 3.4, spread: 5 },
  /** How far from its hole one looks for food, and how fast it goes about. */
  range: 0.95,
  pace: 0.32,
  /** Whoever comes this close makes it run, and it comes out again once they are this far. */
  shy: 4.6,
  calm: 6.5,
  /** Seconds to its hole, and to come out again. */
  flight: 0.45,
  back: 2.6,
  /** Farther off than this nobody can make out one of them. */
  seen: 40,
} as const;

interface Crab {
  readonly x: number;
  readonly y: number;
  readonly z: number;
  readonly phase: number;
  readonly size: number;
  /** 0 out on the sand, 1 down its hole. */
  hidden: number;
}

/**
 * Còng gió: the little crabs that sit in front of their holes on the wet sand and are gone as soon
 * as somebody comes near. They only ever run home, sideways; nobody can touch one.
 */
export class BeachCrabs {
  readonly object = new Group();
  readonly #crabs: readonly Crab[];
  readonly #bodies: InstancedMesh;
  #clock = 0;
  readonly #at = new Vector3();
  readonly #turn = new Quaternion();
  readonly #size = new Vector3();
  readonly #matrix = new Matrix4();
  readonly #up = new Vector3(0, 1, 0);

  constructor(coast: Coast) {
    this.object.name = 'beach-crabs';
    this.#crabs = settle(coast);
    this.#bodies = new InstancedMesh(
      crabShape(),
      new MeshLambertMaterial({ vertexColors: true }),
      this.#crabs.length,
    );
    const holes = new InstancedMesh(
      new CircleGeometry(0.06, 9).rotateX(-Math.PI / 2),
      new MeshLambertMaterial({ color: '#4A3A28' }),
      this.#crabs.length,
    );
    // The sand it has carried out lies round the hole in little balls.
    const balls = new InstancedMesh(
      new IcosahedronGeometry(0.017, 0),
      new MeshLambertMaterial({ color: new Color(PALETTE.sandWet) }),
      this.#crabs.length * 11,
    );
    this.#crabs.forEach(({ x, y, z, phase }, index) => {
      holes.setMatrixAt(index, this.#matrix.makeTranslation(x, y + 0.008, z));
      for (let ball = 0; ball < 11; ball += 1) {
        const angle = phase + ball * 0.42;
        const reach = 0.13 + (ball % 4) * 0.055;
        this.#matrix.makeTranslation(
          x + Math.cos(angle) * reach,
          y + 0.01,
          z + Math.sin(angle) * reach,
        );
        balls.setMatrixAt(index * 11 + ball, this.#matrix);
      }
    });
    this.object.add(this.#bodies, holes, balls);
    for (const mesh of [holes, balls]) mesh.computeBoundingSphere();
    this.#bodies.frustumCulled = false;
  }

  pose(time: number, around: Point3): void {
    const passed = Math.min(Math.max(time - this.#clock, 0), 0.1);
    this.#clock = time;
    let near = false;
    for (const [index, crab] of this.#crabs.entries()) {
      const away = Math.hypot(around.x - crab.x, around.z - crab.z);
      near ||= away < CRABS.seen;
      if (away < CRABS.shy) crab.hidden = Math.min(crab.hidden + passed / CRABS.flight, 1);
      else if (away > CRABS.calm) crab.hidden = Math.max(crab.hidden - passed / CRABS.back, 0);
      this.#place(index, crab, time);
    }
    this.object.visible = near;
    if (near) this.#bodies.instanceMatrix.needsUpdate = true;
  }

  #place(index: number, { x, y, z, phase, size, hidden }: Crab, time: number): void {
    // It goes a little way, stops to eat, and goes on.
    const step = time * CRABS.pace + phase * 3;
    const walked = Math.floor(step) + Math.min((step - Math.floor(step)) * 3, 1);
    const angle = phase + walked * 0.9;
    const reach = CRABS.range * (0.35 + 0.55 * Math.abs(Math.sin(walked * 1.7 + phase)));
    const out = (1 - hidden) * reach;
    const down = hidden > 0.85 ? (hidden - 0.85) / 0.15 : 0;
    this.#at.set(x + Math.cos(angle) * out, y + 0.03 - down * 0.06, z + Math.sin(angle) * out);
    // Crabs go sideways: its flank points along the way.
    this.#turn.setFromAxisAngle(this.#up, -angle + Math.sin(time * 7 + phase) * 0.12 * (1 - down));
    this.#size.setScalar(size * Math.max(1 - down, 0.001));
    this.#bodies.setMatrixAt(index, this.#matrix.compose(this.#at, this.#turn, this.#size));
  }
}

function settle(coast: Coast): Crab[] {
  const random = createRandom(CRABS.seed);
  const crabs: Crab[] = [];
  while (crabs.length < CRABS.count) {
    const z = BAY.north + 6 + random() * (BAY.south - BAY.north - 12);
    const x = coast.shoreAt(z) - CRABS.inland.least - random() * CRABS.inland.spread;
    const phase = random() * 6.28;
    const size = 0.8 + random() * 0.5;
    if (Math.abs(z - SEA_JETTY.z) < 2.4) continue;
    crabs.push({ x, y: coast.heightAt(x, z), z, phase, size, hidden: 0 });
  }
  return crabs;
}

/** One crab, looking towards -Z: a broad shell, eyes on stalks, two claws and eight legs. */
function crabShape() {
  const parts: ColoredPart[] = [
    {
      geometry: new IcosahedronGeometry(0.058, 1).scale(1.25, 0.62, 0.9),
      color: '#D9764A',
      y: 0.012,
    },
  ];
  for (const side of [-1, 1]) {
    parts.push(
      {
        geometry: tube([side * 0.024, 0.03, -0.038], [side * 0.03, 0.075, -0.044], 0.005, 4),
        color: '#D9764A',
      },
      {
        geometry: new IcosahedronGeometry(0.011, 0),
        color: '#1F1A19',
        x: side * 0.03,
        y: 0.08,
        z: -0.044,
      },
      {
        geometry: tube([side * 0.055, 0.01, -0.03], [side * 0.088, 0.02, -0.075], 0.011, 4),
        color: '#E08A55',
      },
      {
        geometry: new IcosahedronGeometry(0.026, 0).scale(0.8, 0.7, 1.3),
        color: '#F0A86A',
        x: side * 0.08,
        y: 0.024,
        z: -0.1,
      },
    );
    for (let leg = 0; leg < 4; leg += 1) {
      const z = -0.02 + leg * 0.022;
      const knee: Point = [side * 0.105, 0.032, z * 1.7];
      parts.push(
        { geometry: tube([side * 0.05, 0.008, z], knee, 0.007, 3), color: '#C9653C' },
        { geometry: tube(knee, [side * 0.14, -0.03, z * 2.1], 0.006, 3, 0.003), color: '#C9653C' },
      );
    }
  }
  return mergeColoredParts(parts);
}
