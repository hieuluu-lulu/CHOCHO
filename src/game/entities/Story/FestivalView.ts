import {
  BufferAttribute,
  BufferGeometry,
  DynamicDrawUsage,
  Group,
  InstancedMesh,
  MathUtils,
  Mesh,
  MeshBasicMaterial,
  Object3D,
  Points,
  type Material,
} from 'three';
import { PALETTE } from '../../../data/palette';
import { STORY_THINGS, type StoryThingFlag } from '../../../data/story';
import { createRandom } from '../../../utils/createRandom';
import { mergeColoredParts, type ColoredPart } from '../../../utils/mergeColoredParts';
import type { FestivalPlacement, StorySystem } from '../../systems/StorySystem';
import { tube } from '../../world/kit/shapes';
import {
  CandleLight,
  createRiverLantern,
  LAMP,
  LANTERN_DROP,
  lampPostParts,
  lanternParts,
} from './lanternModels';
import { BOX_HINGE, createBoxBase, createBoxLid } from './storyModels';

/** Lanterns on the river, how fast they drift, in meters per second, and how long they take to come. */
const AFLOAT = 46;
const DRIFT = 0.34;
const LAUNCH = 14;
/** The lid of the box goes up in so many seconds, and so far. */
const LID = { time: 1.6, open: 1.9 } as const;
/** Between two lanterns on a line, and how far the line sags in the middle. */
const SPACING = 1.35;
const SAG = 0.35;
/** The circle of light under a lamp. */
const POOL = 3.4;
const SEED = 40;

interface Hanging {
  readonly x: number;
  readonly y: number;
  readonly z: number;
}

/**
 * The night by the river: the lamps along the dike that have been lit, lanterns on lines over the
 * landing, the old box, and once that is open the lanterns that drift on the water. All of it is
 * painted light, so that the night costs no more than the day. By day nothing of it is there.
 */
export class FestivalView {
  readonly object = new Group();
  readonly #story: StorySystem;
  readonly #light = new CandleLight(2.6);
  readonly #lamps: readonly {
    flag: StoryThingFlag;
    x: number;
    y: number;
    z: number;
    yaw: number;
  }[];
  readonly #lines: readonly Hanging[];
  readonly #river: FestivalPlacement['river'];
  readonly #posts: InstancedMesh;
  readonly #lanterns: InstancedMesh;
  readonly #afloat: InstancedMesh;
  readonly #pools: InstancedMesh;
  readonly #glow: Points;
  readonly #spots: BufferAttribute;
  readonly #rig: Mesh;
  readonly #box: Group;
  readonly #lid: Mesh;
  readonly #drifting: readonly { x: number; z: number; turn: number; after: number }[];
  readonly #pose = new Object3D();
  /** Simulation time at which the box was opened; null while it is closed. */
  #openedAt: number | null = null;
  #started = false;

  /** `body` is the material of whoever shows the story, and stays theirs. */
  constructor(story: StorySystem, festival: FestivalPlacement, body: Material) {
    this.#story = story;
    this.#river = festival.river;
    const lampFlags = STORY_THINGS.filter(({ kind }) => kind === 'lamp').map(({ flag }) => flag);
    this.#lamps = story.things.flatMap(({ placement: { flag, x, y = 0, z, yaw = 0 } }) =>
      lampFlags.some((lamp) => lamp === flag) ? [{ flag, x, y, z, yaw }] : [],
    );
    this.#lines = festival.lines.flatMap(hangOn);
    const { minX, maxX, minZ, maxZ } = this.#river;
    const random = createRandom(SEED);
    this.#drifting = Array.from({ length: AFLOAT }, (_, index) => ({
      x: MathUtils.lerp(minX, maxX, random() ** 0.7),
      z: MathUtils.lerp(minZ, maxZ, (index + random()) / AFLOAT) - minZ,
      turn: random() * Math.PI * 2,
      after: random() * LAUNCH,
    }));

    const paper = new MeshBasicMaterial({ vertexColors: true });
    const hanging = this.#lamps.length + this.#lines.length;
    this.#posts = new InstancedMesh(mergeColoredParts(lampPostParts()), body, this.#lamps.length);
    this.#lanterns = new InstancedMesh(mergeColoredParts(lanternParts(true)), paper, hanging);
    this.#afloat = new InstancedMesh(createRiverLantern(), paper, AFLOAT);
    this.#pools = new InstancedMesh(CandleLight.disc(POOL), this.#light.pool, hanging);
    this.#spots = new BufferAttribute(new Float32Array((hanging + AFLOAT) * 3), 3);
    this.#spots.setUsage(DynamicDrawUsage);
    this.#glow = new Points(
      new BufferGeometry().setAttribute('position', this.#spots),
      this.#light.air,
    );
    for (const mesh of [this.#posts, this.#lanterns, this.#afloat, this.#pools, this.#glow])
      mesh.frustumCulled = false;
    this.#rig = new Mesh(mergeColoredParts(festival.lines.flatMap(rigOf)), body);
    this.#box = new Group();
    this.#lid = new Mesh(createBoxLid(), body);
    this.#lid.position.set(0, BOX_HINGE.y, BOX_HINGE.z);
    this.#box.add(new Mesh(createBoxBase(), body), this.#lid);
    const { x, y, z, yaw } = festival.box;
    this.#box.position.set(x, y, z);
    this.#box.rotation.y = yaw;
    this.#box.scale.setScalar(1.35);
    this.object.name = 'festival';
    this.object.visible = false;
    this.object.add(this.#posts, this.#lanterns, this.#afloat, this.#pools, this.#glow);
    this.object.add(this.#rig, this.#box);
  }

  /** Poses everything for a point in simulation time, in seconds. */
  update(time: number): void {
    const { festive, opened } = this.#story;
    // Whoever comes back to an open box does not see it open again.
    if (opened) this.#openedAt ??= this.#started ? time : time - LAUNCH - LID.time;
    else this.#openedAt = null;
    this.#started = true;
    this.object.visible = festive;
    if (!festive) return;
    const since = this.#openedAt === null ? 0 : time - this.#openedAt;
    this.#lid.rotation.x = MathUtils.smoothstep(since, 0, LID.time) * LID.open;
    this.#hang(time);
    this.#float(time, since);
    this.#spots.needsUpdate = true;
  }

  dispose(): void {
    this.#light.dispose();
  }

  /** The lamps that are lit, and the lanterns on the lines, which sway. */
  #hang(time: number): void {
    const pose = this.#pose;
    let index = 0;
    for (const [lamp, { flag, x, y, z, yaw }] of this.#lamps.entries()) {
      const lit = this.#story.isFound(flag);
      this.#pose.scale.setScalar(lit ? 1 : 0);
      this.#put(this.#posts, lamp, x, y, z, yaw);
      const [outX, outZ] = [x - Math.sin(yaw) * LAMP.reach, z - Math.cos(yaw) * LAMP.reach];
      this.#lightUp(index, outX, y + LAMP.height + 0.05, outZ, y, time, lit);
      index += 1;
    }
    pose.scale.setScalar(1);
    for (const { x, y, z } of this.#lines) {
      this.#lightUp(index, x, y, z, 0, time, true);
      index += 1;
    }
    this.#posts.instanceMatrix.needsUpdate = true;
    this.#lanterns.instanceMatrix.needsUpdate = true;
    this.#pools.instanceMatrix.needsUpdate = true;
  }

  /** One lantern that hangs from here, with the light round it and on the ground below. */
  #lightUp(
    index: number,
    x: number,
    y: number,
    z: number,
    ground: number,
    time: number,
    lit: boolean,
  ): void {
    const sway = Math.sin(time * 1.3 + index * 1.9) * 0.09;
    this.#pose.scale.setScalar(lit ? 1 : 0);
    this.#put(this.#lanterns, index, x, y, z, index, sway);
    this.#spots.setXYZ(index, x, lit ? y - LANTERN_DROP : -100, z);
    const flicker = 1 + Math.sin(time * 7 + index * 2.3) * 0.03;
    this.#pose.scale.setScalar(lit ? flicker : 0);
    this.#put(this.#pools, index, x, ground + 0.075, z);
  }

  /** What drifts on the river, one after the other from when the box was opened. */
  #float(time: number, since: number): void {
    const { minZ, maxZ, y } = this.#river;
    const first = this.#lamps.length + this.#lines.length;
    const length = maxZ - minZ;
    for (const [index, { x, z, turn, after }] of this.#drifting.entries()) {
      const size = this.#openedAt === null ? 0 : MathUtils.smoothstep(since - after, 0, 2.5);
      const along = minZ + MathUtils.euclideanModulo(z + time * DRIFT, length);
      // Small at both ends of the stretch, where they come and go.
      const edge = MathUtils.smoothstep(Math.min(along - minZ, maxZ - along), 0, 5);
      const side = x + Math.sin(time * 0.21 + turn) * 0.7;
      const bob = Math.sin(time * 1.4 + turn) * 0.02;
      this.#pose.scale.setScalar(size * edge * 1.5);
      this.#put(this.#afloat, index, side, y + bob, along, turn + time * 0.1);
      this.#spots.setXYZ(first + index, side, size * edge > 0.3 ? y + 0.35 : -100, along);
    }
    this.#afloat.instanceMatrix.needsUpdate = true;
  }

  #put(
    mesh: InstancedMesh,
    index: number,
    x: number,
    y: number,
    z: number,
    yaw = 0,
    sway = 0,
  ): void {
    const pose = this.#pose;
    pose.position.set(x, y, z);
    pose.rotation.set(sway, yaw, 0, 'YXZ');
    pose.updateMatrix();
    mesh.setMatrixAt(index, pose.matrix);
  }
}

type Line = FestivalPlacement['lines'][number];

/** Where along a line something hangs, from 0 to 1. */
function pointOn({ from, to, height }: Line, share: number): Hanging {
  return {
    x: MathUtils.lerp(from.x, to.x, share),
    y: height - SAG * 4 * share * (1 - share),
    z: MathUtils.lerp(from.z, to.z, share),
  };
}

/** The lanterns on a line, evenly apart and clear of its poles. */
function hangOn(line: Line): Hanging[] {
  const { from, to } = line;
  const count = Math.max(Math.round(Math.hypot(to.x - from.x, to.z - from.z) / SPACING) - 1, 1);
  return Array.from({ length: count }, (_, index) => pointOn(line, (index + 1) / (count + 1)));
}

/** The two poles of a line, and the string between them. */
function rigOf(line: Line): ColoredPart[] {
  const { from, to, height } = line;
  const poles = [from, to].map(({ x, z }) => ({
    geometry: tube([x, 0, z], [x, height + 0.12, z], 0.045, 7, 0.032),
    color: PALETTE.straw,
  }));
  const pieces = 8;
  const string = Array.from({ length: pieces }, (_, index) => {
    const [a, b] = [pointOn(line, index / pieces), pointOn(line, (index + 1) / pieces)];
    return { geometry: tube([a.x, a.y, a.z], [b.x, b.y, b.z], 0.009, 4), color: PALETTE.woodDark };
  });
  return [...poles, ...string];
}
