import {
  Euler,
  Group,
  InstancedMesh,
  MathUtils,
  Matrix4,
  Mesh,
  MeshLambertMaterial,
  MeshToonMaterial,
  DoubleSide,
  Quaternion,
  Vector3,
  type BufferGeometry,
  type Camera,
  type Color,
  type DataTexture,
} from 'three';
import { HAND_SIZE, HUT_COUNT } from '../../../../shared/baiChoi';
import type { ChoiShow } from '../../pastimes/fair/ChoiShow';
import type { ChoiTeam } from '../../pastimes/fair/ChoiTeam';
import type { ChoiHut, FairPlace } from '../../pastimes/fair/FairPlace';
import { HUT_DETAIL } from '../../world/kit/fairHut';
import { dealtAt } from '../Figure/choiPoses';
import { HAND_DROP } from '../Player/playerRig';
import { CardPrint } from './cardPrint';
import { POLE } from './choiOutfits';
import { createCard, createFlag, createLowDrum, createPaper, createPennant } from './choiProps';
import type { ChoiTeamView } from './ChoiTeamView';

const { cards: RACK, flagPost: POST } = HUT_DETAIL;
const DRAW = 85;
/** A card stands in its rack a little away from whoever looks at it. */
const LEANS = -0.16;
/** So long a card is on its way from the lap into the rack; and a flag takes to come or to go. */
const DEALS = 0.36;
const GROWS = 5;
/** Anh Hiệu has a card between his fingers, with its picture to the front. */
const IN_HAND = new Matrix4()
  .makeRotationX(-2.5)
  .multiply(new Matrix4().makeRotationY(Math.PI))
  .setPosition(0, -HAND_DROP - 0.03, -0.045);
/** On top of the pole, wherever the forearm goes that holds it. */
const ON_POLE = new Matrix4()
  .makeRotationX(POLE.tilt)
  .multiply(new Matrix4().makeTranslation(0, POLE.above - 0.02, 0))
  .premultiply(new Matrix4().makeTranslation(0, -HAND_DROP, 0));

/**
 * What goes into the huts of bài chòi and comes out of them again: three cards in each rack, the
 * little flags on the posts, and the long pennant of whoever has won; besides the card in the hand
 * of anh Hiệu, and the flag on the pole.
 */
export class ChoiHutsView {
  readonly object = new Group();
  readonly #team: ChoiTeam;
  readonly #show: ChoiShow;
  readonly #frames: readonly Matrix4[];
  readonly #middle: Vector3;
  readonly #cards: InstancedMesh;
  readonly #flags: InstancedMesh;
  readonly #pennant: Mesh;
  readonly #carried: Mesh;
  readonly #called: Mesh;
  /** The pictures of the player's own three cards, and of the one that is called. */
  readonly #papers: readonly Mesh[];
  readonly #prints: readonly CardPrint[];
  readonly #materials: (MeshToonMaterial | MeshLambertMaterial)[] = [];
  /** How much of each flag there is by now, from 0 to 1. */
  readonly #grown = new Float32Array(HUT_COUNT * HAND_SIZE);
  readonly #matrix = new Matrix4();
  readonly #place = new Vector3();
  readonly #turn = new Quaternion();
  readonly #euler = new Euler();
  readonly #size = new Vector3();
  #flown = 0;

  constructor(
    { huts, bandHut, band }: Pick<FairPlace, 'huts' | 'bandHut' | 'band'>,
    team: ChoiTeam,
    show: ChoiShow,
    tones: DataTexture,
    groundAt: (x: number, z: number) => number,
  ) {
    [this.#team, this.#show] = [team, show];
    this.#frames = huts.map(({ x, z, yaw, foot }: ChoiHut) =>
      new Matrix4().makeRotationY(yaw).setPosition(x, groundAt(foot.x, foot.z), z),
    );
    this.#middle = new Vector3((huts[0]?.foot.x ?? 0) + 3, 1.5, bandHut.z - 8);
    const solid = new MeshToonMaterial({ vertexColors: true, gradientMap: tones });
    const cloth = new MeshToonMaterial({
      ...{ vertexColors: true, gradientMap: tones, side: DoubleSide },
    });
    this.#materials.push(solid, cloth);
    const many = (geometry: BufferGeometry, material: MeshToonMaterial): InstancedMesh => {
      const mesh = new InstancedMesh(geometry, material, HUT_COUNT * HAND_SIZE);
      // They are spread over the whole ground, and move: whoever shows them knows how far that is.
      mesh.frustumCulled = false;
      return mesh;
    };
    this.#cards = many(createCard(), solid);
    this.#flags = many(createFlag(), cloth);
    this.#flags.castShadow = true;
    const single = (geometry: BufferGeometry, material = cloth): Mesh => {
      const mesh = new Mesh(geometry, material);
      mesh.matrixAutoUpdate = false;
      mesh.castShadow = true;
      return mesh;
    };
    this.#pennant = single(createPennant());
    this.#carried = single(this.#flags.geometry);
    this.#called = single(this.#cards.geometry, solid);
    this.#prints = Array.from({ length: HAND_SIZE + 1 }, () => new CardPrint());
    const paper = createPaper();
    this.#papers = this.#prints.map(({ texture }) => {
      const material = new MeshLambertMaterial({ map: texture, alphaTest: 0.5 });
      this.#materials.push(material);
      const mesh = new Mesh(paper, material);
      mesh.matrixAutoUpdate = false;
      return mesh;
    });
    const drum = new Mesh(createLowDrum(), solid);
    const stand = band[1] ?? bandHut;
    drum.position.set(
      stand.x - Math.sin(bandHut.yaw) * 0.4,
      groundAt(bandHut.foot.x, bandHut.foot.z) + bandHut.floor + 0.012,
      stand.z - Math.cos(bandHut.yaw) * 0.4,
    );
    drum.castShadow = true;
    this.object.name = 'choi-huts';
    this.object.visible = false;
    this.object.add(this.#cards, this.#flags, this.#pennant, this.#carried, this.#called);
    this.object.add(drum, ...this.#papers);
  }

  /** The cards and the flags hang in the same light as those who play with them. */
  setLight(light: Color): void {
    for (const { color } of this.#materials) color.copy(light);
  }

  /** One step: `open` is whether anybody sits there; whatever is left is taken down afterwards. */
  step(dt: number, open: boolean): void {
    const { huts } = this.#show;
    huts.forEach(({ flags }, hut) => {
      const count = open ? bits(flags) - this.#team.runner.dueAt(hut) : 0;
      for (let flag = 0; flag < HAND_SIZE; flag += 1) {
        const at = hut * HAND_SIZE + flag;
        const goal = flag < count ? 1 : 0;
        const now = this.#grown[at] ?? 0;
        this.#grown[at] = now + MathUtils.clamp(goal - now, -dt * GROWS, dt * GROWS);
      }
    });
  }

  /** Call once the people have been posed. `own` is the hut of the player, whose cards one sees. */
  update(time: number, camera: Camera, open: boolean, own: number | null, crew: ChoiTeamView) {
    const near = this.#middle.distanceTo(camera.position) < DRAW;
    this.object.visible = near;
    if (!near) return;
    this.#dealOut(open, own);
    this.#fly(time);
    this.#hold(crew);
  }

  dispose(): void {
    this.object.traverse((part) => {
      if (part instanceof Mesh) (part.geometry as BufferGeometry).dispose();
    });
    this.#cards.dispose();
    this.#flags.dispose();
    for (const material of this.#materials) material.dispose();
    for (const print of this.#prints) print.dispose();
  }

  /** Three cards in every rack: while they are dealt they come up from the lap, one by one. */
  #dealOut(open: boolean, own: number | null): void {
    const { scene, since, huts } = this.#show;
    for (const paper of this.#papers) paper.visible = false;
    huts.forEach(({ cards }, hut) => {
      for (let card = 0; card < HAND_SIZE; card += 1) {
        const at = hut * HAND_SIZE + card;
        const known = open && scene !== 'rest' ? cards[card] : undefined;
        const share =
          known === undefined
            ? 0
            : scene === 'ready'
              ? MathUtils.smoothstep(since, dealtAt(card) - DEALS, dealtAt(card))
              : 1;
        const x = RACK.x + (card - 1) * RACK.gap;
        const [from, to] = [1 - share, share];
        this.#place.set(
          x * (0.35 + 0.65 * to),
          RACK.y + 0.06 * from + Math.sin(share * Math.PI) * 0.07,
          RACK.z + 0.34 * from,
        );
        this.#set(hut, LEANS - 0.5 * from, 0, share);
        this.#cards.setMatrixAt(at, this.#matrix);
        const paper = this.#papers[card];
        if (hut !== own || known === undefined || share === 0 || !paper) continue;
        this.#prints[card]?.show(known);
        paper.visible = this.#prints[card]?.texture != null;
        paper.matrix.copy(this.#matrix);
        paper.matrixWorldNeedsUpdate = true;
      }
    });
    this.#cards.instanceMatrix.needsUpdate = true;
  }

  /** The flags stand out from their posts, and turn a little in the wind. */
  #fly(time: number): void {
    this.#pennant.visible = false;
    this.#flown = 0;
    this.#show.huts.forEach(({ won }, hut) => {
      for (let flag = 0; flag < HAND_SIZE; flag += 1) {
        const at = hut * HAND_SIZE + flag;
        const grown = this.#grown[at] ?? 0;
        if (grown > 0) this.#flown += 1;
        const wind =
          Math.sin(time * 2.1 + hut * 1.7 + flag) * 0.22 + Math.sin(time * 5.3 + at) * 0.05;
        this.#place.set(POST.x, POST.heights[flag] ?? 0, POST.z);
        const wins = flag === HAND_SIZE - 1 && won < Infinity;
        this.#set(hut, -POST.lean * (wins ? 0.6 : 1), wind, grown);
        if (wins && grown > 0) {
          this.#pennant.visible = true;
          this.#pennant.matrix.copy(this.#matrix);
          this.#pennant.matrixWorldNeedsUpdate = true;
          this.#matrix.makeScale(0, 0, 0);
        }
        this.#flags.setMatrixAt(at, this.#matrix);
      }
    });
    this.#flags.visible = this.#flown > 0;
    this.#flags.instanceMatrix.needsUpdate = true;
  }

  /** What is in the hands of anh Hiệu, and of whoever runs. */
  #hold(crew: ChoiTeamView): void {
    const { runner } = this.#team;
    const hand = crew.showsCard ? crew.handOf('hieu') : null;
    const paper = this.#papers[HAND_SIZE];
    const { card } = this.#show;
    this.#called.visible = hand !== null && card !== null;
    if (hand && card !== null) {
      this.#called.matrix.multiplyMatrices(hand, IN_HAND);
      this.#called.matrixWorldNeedsUpdate = true;
      this.#prints[HAND_SIZE]?.show(card);
      if (paper) {
        paper.visible = this.#prints[HAND_SIZE]?.texture != null;
        paper.matrix.copy(this.#called.matrix);
        paper.matrixWorldNeedsUpdate = true;
      }
    }
    const pole = runner.laden ? crew.handOf('runner') : null;
    const wins = pole !== null && (this.#show.huts[runner.goal ?? -1]?.won ?? Infinity) < Infinity;
    this.#carried.visible = pole !== null && !wins;
    if (!pole) return;
    const flag = wins ? this.#pennant : this.#carried;
    flag.visible = true;
    flag.matrix.multiplyMatrices(pole, ON_POLE);
    flag.matrixWorldNeedsUpdate = true;
  }

  /** Writes where something is that is at `#place` in a hut, leaning, turned and so large. */
  #set(hut: number, lean: number, turn: number, size: number): void {
    this.#euler.set(lean, turn, 0);
    this.#matrix.compose(
      this.#place,
      this.#turn.setFromEuler(this.#euler),
      this.#size.setScalar(size),
    );
    const frame = this.#frames[hut];
    if (frame) this.#matrix.premultiply(frame);
  }
}

const bits = (flags: number): number => (flags & 1) + ((flags >> 1) & 1) + ((flags >> 2) & 1);
