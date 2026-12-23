import {
  BackSide,
  DoubleSide,
  Group,
  InstancedMesh,
  MathUtils,
  Mesh,
  MeshBasicMaterial,
  MeshToonMaterial,
  Object3D,
  RingGeometry,
  SphereGeometry,
  type BufferGeometry,
  type DataTexture,
} from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { PALETTE } from '../../../data/palette';
import type { StorySystem } from '../../systems/StorySystem';
import { mergeColoredParts } from '../../../utils/mergeColoredParts';
import { BODY_ORDER, CONTOUR_ORDER, createContour } from '../celShading';

const PAPER = '#FBF3DC';
const INK = '#5B4A3A';
/** How high the page floats over where it lies, and a speech bubble over what somebody stands on. */
const PAGE_HEIGHT = 0.7;
const SIGN_HEIGHT = 1.78;
/** How many sheets the wind takes, and for how long they are seen. */
const SHEETS = 6;
const GUST = 2.6;

/**
 * What the story puts into the world: a speech bubble over whoever has something new to say, the
 * lost page where it lies, and for a moment the sheets that a gust of wind carries off. It only
 * reads the `StorySystem`.
 */
export class StoryView {
  readonly object = new Group();
  readonly #story: StorySystem;
  readonly #signs: InstancedMesh;
  readonly #page: Mesh;
  readonly #ring: Mesh;
  readonly #sheets: InstancedMesh;
  readonly #pose = new Object3D();
  /** Simulation time at which the wind got up; a long time ago if it never did. */
  #gustAt = -Infinity;
  #time = 0;

  /** `tones` is the shading ramp of whoever shows the story; it stays theirs. */
  constructor(story: StorySystem, tones: DataTexture) {
    this.#story = story;
    this.object.name = 'story';
    const toon = new MeshToonMaterial({
      vertexColors: true,
      gradientMap: tones,
      side: DoubleSide,
    });
    const outline = new MeshBasicMaterial({ color: '#4A3327', side: BackSide, depthWrite: false });

    this.#signs = new InstancedMesh(createBubble(), toon, Math.max(story.villagers.length, 1));
    this.#signs.name = 'story-signs';
    this.#signs.renderOrder = BODY_ORDER;
    this.#signs.frustumCulled = false;

    const page = createPage();
    this.#page = new Mesh(page, toon);
    this.#page.name = 'story-page';
    this.#page.renderOrder = BODY_ORDER;
    const contour = new Mesh(createContour(page, 0.012), outline);
    contour.renderOrder = CONTOUR_ORDER;
    this.#page.add(contour);
    this.#ring = new Mesh(
      new RingGeometry(0.4, 0.52, 28).rotateX(-Math.PI / 2),
      new MeshBasicMaterial({ color: PALETTE.gold }),
    );

    this.#sheets = new InstancedMesh(
      new RoundedBoxGeometry(0.34, 0.44, 0.006, 1, 0.003),
      new MeshBasicMaterial({ color: PAPER, side: DoubleSide }),
      SHEETS,
    );
    this.#sheets.name = 'story-sheets';
    this.#sheets.frustumCulled = false;
    this.#sheets.visible = false;
    this.object.add(this.#signs, this.#page, this.#ring, this.#sheets);
  }

  /** The wind gets up where somebody stands: the sheets of the list are off. */
  gust(): void {
    this.#gustAt = this.#time;
  }

  /**
   * Poses everything for a point in simulation time, in seconds. `cameraYaw` is the way the
   * camera looks: speech bubbles show it their face, not their edge.
   */
  update(time: number, cameraYaw: number): void {
    this.#time = time;
    const story = this.#story;
    const pose = this.#pose;
    let signs = false;
    story.villagers.forEach(({ placement }, index) => {
      const shown = !story.active && story.hasNews(placement.id);
      signs ||= shown;
      const bob = Math.sin(time * 3 + index * 1.7) * 0.06;
      const { x, y, z } = placement.sign ?? {
        x: placement.x,
        y: (placement.y ?? 0) + SIGN_HEIGHT,
        z: placement.z,
      };
      pose.position.set(x, y + bob, z);
      pose.rotation.set(0, cameraYaw + Math.sin(time * 1.6 + index) * 0.3, 0);
      pose.scale.setScalar(shown ? 1 : 0);
      pose.updateMatrix();
      this.#signs.setMatrixAt(index, pose.matrix);
    });
    this.#signs.visible = signs;
    this.#signs.instanceMatrix.needsUpdate = true;

    const { page } = story;
    this.#page.visible = page !== null;
    this.#ring.visible = page !== null;
    if (page) {
      const lift = PAGE_HEIGHT + Math.sin(time * 2.2) * 0.07;
      this.#page.position.set(page.x, lift, page.z);
      this.#page.rotation.set(0.25, time * 1.3, Math.sin(time * 1.7) * 0.12);
      this.#ring.position.set(page.x, 0.06, page.z);
      this.#ring.scale.setScalar(1 + Math.sin(time * 3) * 0.07);
    }
    this.#poseSheets(time);
  }

  /** Sheets whirled up from between the friends and carried off down the lane, towards the page. */
  #poseSheets(time: number): void {
    const flown = (time - this.#gustAt) / GUST;
    const flying = flown >= 0 && flown < 1;
    this.#sheets.visible = flying;
    if (!flying) return;
    const [from] = this.#story.villagers;
    const start = from?.placement ?? { x: 0, z: 0 };
    const pose = this.#pose;
    for (let index = 0; index < SHEETS; index += 1) {
      // Each its own way: up in a spiral, then off to the west and south.
      const turn = index * 2.4 + flown * (5 + index);
      const reach = flown * (5 + index * 1.6);
      const rise = Math.sin(Math.min(flown * 1.4, 1) * Math.PI) * (2.2 + (index % 3) * 0.5);
      pose.position.set(
        start.x + 0.6 - reach * 0.75 + Math.cos(turn) * 0.5,
        1.1 + rise,
        start.z + reach * 0.55 + Math.sin(turn) * 0.5,
      );
      pose.rotation.set(turn * 1.3, turn, turn * 0.7);
      pose.scale.setScalar(MathUtils.smoothstep(1 - flown, 0, 0.25));
      pose.updateMatrix();
      this.#sheets.setMatrixAt(index, pose.matrix);
    }
    this.#sheets.instanceMatrix.needsUpdate = true;
  }
}

/** A speech bubble with three dots: somebody has something to say. */
function createBubble(): BufferGeometry {
  return mergeColoredParts([
    { geometry: new SphereGeometry(1, 14, 10).scale(0.26, 0.2, 0.09), color: PAPER },
    {
      geometry: new SphereGeometry(1, 8, 6).scale(0.07, 0.09, 0.05),
      color: PAPER,
      x: -0.12,
      y: -0.2,
    },
    ...[-0.11, 0, 0.11].flatMap((x) =>
      [-1, 1].map((face) => ({
        geometry: new SphereGeometry(0.034, 8, 6),
        color: INK,
        x,
        z: face * 0.075,
      })),
    ),
  ]);
}

/** A page of the list: a sheet torn from an exercise book, ruled, with a title in red. */
function createPage(): BufferGeometry {
  const lines = [0.08, 0.01, -0.06, -0.13].flatMap((y) =>
    [-1, 1].map((face) => ({
      geometry: new RoundedBoxGeometry(0.26, 0.016, 0.004, 1, 0.002),
      color: '#7BA7C9',
      y,
      z: face * 0.008,
    })),
  );
  const title = [-1, 1].map((face) => ({
    geometry: new RoundedBoxGeometry(0.2, 0.035, 0.004, 1, 0.002),
    color: PALETTE.paperRed,
    y: 0.16,
    z: face * 0.008,
  }));
  return mergeColoredParts([
    { geometry: new RoundedBoxGeometry(0.36, 0.48, 0.012, 2, 0.005), color: PAPER },
    ...lines,
    ...title,
  ]);
}
