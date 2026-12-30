import {
  BufferGeometry,
  Color,
  DoubleSide,
  Group,
  MathUtils,
  Mesh,
  MeshBasicMaterial,
  MeshLambertMaterial,
  PlaneGeometry,
  Points,
  Vector3,
  type MeshMatcapMaterial,
} from 'three';
import { FAIR_CONFIG, type CraftedKind } from '../../../data/fair';
import { FIGURE_LOOKS } from '../../../data/figureLooks';
import { mergeColoredParts } from '../../../utils/mergeColoredParts';
import type { CraftWork } from '../../pastimes/fair/LanternMaking';
import { Hands } from '../Figure/Hands';
import type { PlayerPose } from '../Player/PlayerAnimator';
import { CandleLight } from '../Story/lanternModels';
import { craftMoment, createCraftMoment, WORKPLACE, type Tool } from './craftHands';
import { brushInHand, stripInHand } from './craftTable';
import { CELLOPHANE, type CellophaneId } from './lanternPaper';
import {
  createGlowing,
  dropOf,
  lanternShape,
  layersOf,
  STICK_TIP,
  stickParts,
  thread,
} from './LanternShapes';

const { lerp, smoothstep } = MathUtils;
/** Bamboo as it is before there is a light behind it: so much brighter than against one. */
const RAW = new Color(2.7, 6.2, 9.5);
/** What is seen of a step begins and ends within it, while the hands are there. */
const GROWS: Readonly<Record<string, readonly [from: number, to: number]>> = {
  frame: [0.12, 0.96],
  paper: [0.24, 0.92],
  paint: [0.2, 0.94],
  tassels: [0.08, 0.42],
};
const LAYERS = ['frame', 'paper', 'paint', 'tassels'] as const;
/** The sheet that is laid over each kind. */
const SHEETS: Readonly<Record<CraftedKind, CellophaneId>> = {
  star: 'red',
  carp: 'orange',
  rabbit: 'white',
  dog: 'gold',
};
/** So bright the paper is before the candle burns, and it flares up with it. */
const DARK = 0.34;
const LIGHT = { halo: 1.5, pool: 1.5 } as const;

interface Pieces {
  readonly object: Group;
  readonly layers: readonly Mesh<BufferGeometry, MeshLambertMaterial>[];
  /** Above the candle it is tied to its thread, and so far below it the lantern ends. */
  readonly drop: number;
  readonly foot: number;
}

/** What somebody makes on the mat, and where its candle is, in the world. */
export interface Craft {
  readonly making: CraftWork;
  readonly candle: Readonly<Vector3>;
}

/** A lantern that somebody makes: it grows on the mat before them, step by step. */
export class CraftView implements Craft {
  readonly object = new Group();
  /** Where its candle is now, in the world. */
  readonly candle = new Vector3();
  readonly making: CraftWork;
  readonly #hands = new Hands(FIGURE_LOOKS.player.scale);
  readonly #pieces = new Map<CraftedKind, Pieces>();
  readonly #wood = new MeshLambertMaterial({ vertexColors: true });
  readonly #raw = new MeshLambertMaterial({ vertexColors: true, color: RAW });
  readonly #cellophane: MeshMatcapMaterial = createGlowing();
  readonly #lit = new Mesh(new BufferGeometry(), this.#cellophane);
  readonly #light = new CandleLight(LIGHT.halo);
  readonly #glow: Points;
  readonly #pool: Mesh;
  readonly #tools: Readonly<Record<'strip' | 'brush' | 'stick', Mesh>>;
  readonly #sheet: Mesh<PlaneGeometry, MeshBasicMaterial>;
  readonly #moment = createCraftMoment();
  readonly #fist = new Vector3();
  readonly #other = new Vector3();
  #time = 0;

  constructor(making: CraftWork) {
    this.making = making;
    this.#glow = new Points(new BufferGeometry().setFromPoints([new Vector3()]), this.#light.air);
    this.#pool = new Mesh(CandleLight.disc(LIGHT.pool), this.#light.pool);
    this.#tools = {
      strip: new Mesh(mergeColoredParts(stripInHand()), this.#wood),
      brush: new Mesh(mergeColoredParts(brushInHand()), this.#wood),
      stick: new Mesh(mergeColoredParts(stickParts()), this.#wood),
    };
    const paper = {
      transparent: true,
      opacity: 0.86,
      side: DoubleSide,
      depthWrite: false,
    } as const;
    this.#sheet = new Mesh(
      new PlaneGeometry(1, 0.3).translate(0, -0.13, 0),
      new MeshBasicMaterial(paper),
    );
    this.object.name = 'lantern-craft';
    this.object.visible = false;
    this.object.add(this.#lit, this.#glow, this.#pool, this.#sheet);
    this.object.add(...Object.values(this.#tools));
  }

  /** What the lanterns over the mat make of its colours. */
  setLight(light: Color): void {
    this.#wood.color.copy(light);
    this.#raw.color.copy(RAW).multiply(light);
  }

  step(dt: number): void {
    if (this.making.place) this.#time += dt;
  }

  /** `turned` is the way the lantern looks, in the world. */
  update(feet: Readonly<Vector3>, yaw: number, pose: PlayerPose, turned: number): void {
    const { place, kind, laid, work, progress } = this.making;
    this.object.visible = place !== null;
    if (!place) return;
    const { object } = this.#hands;
    object.position.copy(feet);
    object.rotation.y = yaw;
    this.#hands.take(pose);
    const moment = craftMoment(work, this.#moment);
    this.#hold(progress < 1 || laid >= 4 ? moment.tool : null, moment.sheet, yaw, kind);

    const { drop, foot, object: lantern, layers } = this.#piecesOf(kind);
    this.#hang(place, yaw, turned, moment.lift, drop, foot);
    const burns = laid === 5 && progress >= FAIR_CONFIG.craft.catches;
    for (const [other, { object: its }] of this.#pieces) its.visible = other === kind && !burns;
    layers.forEach((mesh, index) => {
      mesh.visible = laid > index;
      const [from, to] = GROWS[LAYERS[index] ?? 'frame'] ?? [0, 1];
      const share = laid === index + 1 ? smoothstep(progress, from, to) : 1;
      const count = mesh.geometry.getAttribute('position').count / 3;
      mesh.geometry.setDrawRange(0, Math.ceil(count * share) * 3);
    });
    lantern.position.copy(this.#lit.position);
    lantern.rotation.copy(this.#lit.rotation);
    this.#shine(burns, progress, kind);
  }

  dispose(): void {
    for (const { layers } of this.#pieces.values())
      for (const { geometry } of layers) geometry.dispose();
    for (const { geometry } of Object.values(this.#tools)) geometry.dispose();
    this.#sheet.geometry.dispose();
    this.#sheet.material.dispose();
    this.#glow.geometry.dispose();
    this.#pool.geometry.dispose();
    for (const one of [this.#wood, this.#raw, this.#cellophane, this.#light]) one.dispose();
    this.#cellophane.matcap?.dispose();
  }

  /** On the mat it stands on its foot; on the stick it hangs from its thread, and swings a little. */
  #hang(
    { x, z, floor = 0 }: { readonly x: number; readonly z: number; readonly floor?: number },
    yaw: number,
    turned: number,
    lift: number,
    drop: number,
    foot: number,
  ): void {
    const [, , ahead] = WORKPLACE.lantern;
    const { position, rotation } = this.#lit;
    const [sin, cos] = [Math.sin(yaw), Math.cos(yaw)];
    const tip = STICK_TIP;
    const fist = this.#hands.at(-1, this.#fist);
    position.set(
      lerp(x + ahead * sin, fist.x + tip.x * cos + tip.z * sin, lift),
      lerp(floor + foot + drop, fist.y + tip.y, lift),
      lerp(z + ahead * cos, fist.z + tip.z * cos - tip.x * sin, lift),
    );
    const sway = Math.sin(this.#time * 2.1) * 0.05 * lift;
    rotation.set(sway, turned, Math.sin(this.#time * 1.6) * 0.04 * lift);
    this.candle.set(position.x, position.y - drop, position.z);
  }

  /** Its candle burns: the paper flares up, and there is light all round. */
  #shine(burns: boolean, progress: number, kind: CraftedKind): void {
    this.#lit.visible = this.#glow.visible = this.#pool.visible = burns;
    if (!burns) return;
    this.#lit.geometry = lanternShape(kind).shape;
    const { catches } = FAIR_CONFIG.craft;
    const grown = smoothstep(progress, catches, 1);
    const flickers = 1 + Math.sin(this.#time * 23) * 0.12 * (1 - grown);
    this.#cellophane.color.setScalar(lerp(DARK, 1, grown) * flickers);
    this.#light.air.opacity = 0.85 * grown;
    this.#light.pool.opacity = 0.5 * grown;
    this.#glow.position.copy(this.candle);
    this.#pool.position.set(this.candle.x, (this.making.place?.floor ?? 0) + 0.05, this.candle.z);
  }

  /** What is in the hands goes where they are. */
  #hold(tool: Tool, rest: number, yaw: number, kind: CraftedKind): void {
    const { strip, brush, stick } = this.#tools;
    [strip.visible, brush.visible] = [tool === 'strip', tool === 'brush'];
    stick.visible = tool === 'stick' || tool === 'raised';
    const right = this.#hands.at(1, this.#fist);
    for (const one of [strip, brush, stick]) {
      one.position.copy(right);
      one.rotation.set(0, yaw, 0);
    }
    // Along the forearm at first, and then up and out over the mat.
    if (tool === 'raised') this.#hands.at(-1, stick.position);
    this.#sheet.visible = tool === 'sheet';
    if (tool !== 'sheet') return;
    const left = this.#hands.at(-1, this.#other);
    this.#sheet.material.color.set(CELLOPHANE[SHEETS[kind]].paper);
    this.#sheet.position.lerpVectors(left, right, 0.5);
    this.#sheet.scale.set(left.distanceTo(right) + 0.06, Math.max(rest, 0.02), 1);
    this.#sheet.rotation.set(-0.7, Math.atan2(left.z - right.z, right.x - left.x), 0, 'YXZ');
  }

  #piecesOf(kind: CraftedKind): Pieces {
    const known = this.#pieces.get(kind);
    if (known) return known;
    const parts = layersOf(kind);
    const drop = dropOf(parts);
    const object = new Group();
    const layers = LAYERS.map((layer) => {
      const tied = layer === 'tassels' ? [...parts[layer], thread(parts.top)] : parts[layer];
      const merged = mergeColoredParts(tied);
      const geometry = (merged.index ? merged.toNonIndexed() : merged).translate(0, -drop, 0);
      const mesh = new Mesh(geometry, layer === 'frame' ? this.#raw : this.#wood);
      mesh.name = `lantern-${layer}`;
      object.add(mesh);
      return mesh;
    });
    const pieces = { object, layers, drop, foot: parts.foot };
    this.#pieces.set(kind, pieces);
    this.object.add(object);
    return pieces;
  }
}
