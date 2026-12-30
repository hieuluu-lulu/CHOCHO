import {
  BufferGeometry,
  Color,
  Group,
  MathUtils,
  Mesh,
  MeshLambertMaterial,
  Points,
  Vector3,
  type Camera,
} from 'three';
import type { ExpressionId } from '../../data/expressions';
import {
  CRAFTED_KINDS,
  FAIR_CONFIG,
  FAIR_HOURS,
  LANTERN_STEPS,
  type CraftedKind,
} from '../../data/fair';
import { createFolkLook } from '../../data/folk';
import { createToneRamp } from '../../game/entities/celShading';
import { craftMoment, createCraftMoment } from '../../game/entities/Fair/craftHands';
import type { Craft } from '../../game/entities/Fair/CraftView';
import {
  brushInHand,
  MATCH_HEAD,
  matchInHand,
  stripInHand,
} from '../../game/entities/Fair/craftTable';
import { WorkTable } from '../../game/entities/Fair/WorkTable';
import { craftLantern, lightCandle, showLantern } from '../../game/entities/Figure/lanternPoses';
import { createFolkPose, type FolkPose } from '../../game/entities/Folk/folkPoses';
import { WalkerCrew } from '../../game/entities/Folk/WalkerCrew';
import { HAND_DROP } from '../../game/entities/Player/playerRig';
import { CandleLight } from '../../game/entities/Story/lanternModels';
import { FairGoers } from '../../game/pastimes/fair/FairGoers';
import type { FairPlace } from '../../game/pastimes/fair/FairPlace';
import type { WaysHome } from '../../game/pastimes/group/Homegoers';
import { passersOf } from '../../game/pastimes/group/PassingBody';
import { Walker } from '../../game/pastimes/group/Walker';
import type { CollisionWorld } from '../../game/physics/CollisionWorld';
import type { FairNight } from '../../game/systems/FairNight';
import type { Hush } from '../../game/systems/Hush';
import type { Passerby } from '../../game/systems/Passerby';
import { mergeColoredParts } from '../../utils/mergeColoredParts';
import { floorOf } from '../floorOf';
import { MovingPosts } from '../MovingPosts';
import type { GlowAt } from './LanternFair';

const { damp, lerp, smoothstep } = MathUtils;
/** What the two of them look like. */
const SEEDS = [6227, 6233] as const;
const GOERS_SEED = 41;
const RATE = { kneels: 5, shows: 8, unpacks: 3 } as const;
/** Whoever is that close to the middle of the mat stands on it. */
const MAT = { x: 1.8, z: 1.25 } as const;
const FIST = new Vector3(0, -HAND_DROP, 0);
/** One paints, the other ties a frame: which step, and how long it takes them, with a look round. */
const WORK = [
  { step: 2, takes: 4.4 },
  { step: 0, takes: 6.2 },
] as const;
/** The match is held so far below the candle, and to the side from which it comes. */
const UNDER = { down: 0.1, off: 0.1 } as const;
const DAYLIGHT = new Color(1, 1, 1);
const JOINTS = Object.keys(createFolkPose()) as (keyof FolkPose)[];

export interface MakersSources {
  readonly place: FairPlace;
  readonly world: CollisionWorld;
  readonly hush: Hush;
  readonly ways: WaysHome | null;
  readonly night: FairNight;
}

/**
 * The two on the mat who make lanterns all evening. Whoever sits down with them is shown one kind
 * after the other; and when theirs is ready, the one across from them has a match for its candle.
 */
export class MakersStage {
  readonly object = new Group();
  readonly passersby: readonly Passerby[];
  /** What the lanterns over the mat make of all colours there. */
  readonly light = new Color(1, 1, 1);
  readonly #night: FairNight;
  readonly #tones = createToneRamp();
  readonly #makers: readonly Walker<'helps'>[];
  readonly #looks = SEEDS.map((seed) =>
    createFolkLook({ seed, task: 'chat', hold: 'none', hat: 'none', old: true }),
  );
  readonly #goers: FairGoers;
  readonly #crew: WalkerCrew;
  readonly #posts: MovingPosts;
  readonly #table: WorkTable;
  readonly #wood = new MeshLambertMaterial({ vertexColors: true });
  /** The brush of the one, a strip of bamboo for the other. */
  readonly #tools: readonly Mesh[];
  readonly #match: Mesh;
  readonly #light = new CandleLight(0.55);
  readonly #flame: Points;
  readonly #work = createFolkPose();
  readonly #moment = createCraftMoment();
  readonly #fist = new Vector3();
  readonly #aim = new Vector3();
  /** How far each of them is down on their heels, and has put their own work aside, 0 to 1. */
  readonly #kneels = SEEDS.map(() => 0);
  readonly #asides = SEEDS.map(() => 0);
  readonly #floor: number;
  #craft: Craft | null = null;
  /** Which of them helps with it; which kind they hold up, and how far. */
  #helper = 0;
  #kind: CraftedKind = CRAFTED_KINDS[0];
  #shown = 0;
  #unpacked = 0;

  constructor({ place, world, night, hush, ways }: MakersSources) {
    this.#night = night;
    const { mat, ground } = place;
    const { makers, middle, thick } = mat;
    this.#makers = makers.map((stand, index) => new Walker(index, stand));
    this.#goers = new FairGoers(this.#makers, {
      ...{ night, hush, ways, seed: GOERS_SEED },
      by: () => FAIR_HOURS.open[0],
      ready: (index) => (this.#kneels[index] ?? 0) < 0.04,
    });
    const land = floorOf(world);
    const floor = land(middle.x, middle.z) + thick;
    this.#floor = floor;
    const heightAt = (x: number, z: number): number =>
      Math.abs(x - middle.x) < MAT.x && Math.abs(z - middle.z) < MAT.z ? floor : land(x, z);
    this.#crew = new WalkerCrew(
      'lantern-makers',
      this.#makers.map(({ body }) => body),
      this.#looks,
      this.#tones,
      heightAt,
    );
    this.#posts = new MovingPosts(world, ground, this.#makers.length);
    this.passersby = passersOf<string>(this.#makers, {
      ...{ seed: GOERS_SEED, floorAt: heightAt, ease: { idle: 'settled', helps: 'settled' } },
      gone: (index) => this.#goers.isGone(index),
    });
    this.#table = new WorkTable(mat, floor);
    this.#tools = [brushInHand(), stripInHand()].map(
      (parts) => new Mesh(mergeColoredParts(parts), this.#wood),
    );
    this.#match = new Mesh(mergeColoredParts(matchInHand()), this.#wood);
    const { x, y, z } = MATCH_HEAD;
    this.#flame = new Points(
      new BufferGeometry().setFromPoints([new Vector3(x, y, z)]),
      this.#light.air,
    );
    this.#match.add(this.#flame);
    this.object.name = 'lantern-makers';
    this.object.add(this.#crew.object, this.#table.object, this.#match, ...this.#tools);
  }

  /** Whether one of them is at work, and has time for somebody who sits down with them. */
  get present(): boolean {
    return this.#kneels.some((share) => share > 0.9);
  }

  /** Somebody makes a lantern there; null for nobody. */
  serve(craft: Craft | null): void {
    this.#craft = craft;
  }

  setOutlineDistance(distance: number): void {
    this.#crew.setOutlineDistance(distance);
  }

  step(dt: number): void {
    this.#goers.step(dt);
    const making = this.#craft?.making;
    const place = making?.place ?? null;
    if (place) this.#helper = this.#nearest(place.x, place.z);
    this.#makers.forEach((walker, index) => {
      const here = this.#goers.isHere(index);
      const helps = place !== null && index === this.#helper;
      if (here && helps && walker.mood === 'idle') walker.stay('helps');
      else if (!helps && walker.mood === 'helps') walker.go([], walker.home, 'idle', 1);
      walker.step(dt);
      const { body } = walker;
      if (helps) body.turnTo(place.x, place.z, dt);
      const stays = here && this.#night.on && !body.aside.active;
      this.#kneels[index] = damp(this.#kneels[index] ?? 0, stays ? 1 : 0, RATE.kneels, dt);
      this.#asides[index] = damp(this.#asides[index] ?? 0, helps ? 1 : 0, RATE.kneels, dt);
      this.#posts.put(index, body, here);
    });
    this.#crew.step(dt);
    this.#unpacked = damp(this.#unpacked, this.present ? 1 : 0, RATE.unpacks, dt);
    // One kind is put down before the next one is taken up.
    const wanted = making && place && making.laid === 0 ? making.kind : null;
    if (this.#shown < 0.06 && wanted) this.#kind = wanted;
    const shows = wanted !== null && wanted === this.#kind;
    this.#shown = damp(this.#shown, shows ? 1 : 0, RATE.shows, dt);
  }

  cull(alpha: number, camera: Camera, glow: GlowAt | null): void {
    this.#crew.update(alpha, camera, !this.#goers.anybody, this.#pose, this.#feeling, (index) =>
      this.#goers.isGone(index),
    );
    const { x, z } = this.#makers[0]?.body ?? { x: 0, z: 0 };
    this.light.copy(glow?.({ x, z }, false) ?? DAYLIGHT);
    this.#crew.setLight(this.light);
    this.#wood.color.copy(this.light);
    this.#table.setLight(this.light);
    this.#table.unpacked = this.#unpacked;
    if (this.#unpacked < 0.02) {
      this.#match.visible = false;
      for (const tool of this.#tools) tool.visible = false;
      return;
    }
    this.#tools.forEach((tool, index) => {
      const walker = this.#makers[index];
      this.#table.putAside(index, this.#asides[index] ?? 0);
      const busy = walker?.mood !== 'helps' && (this.#kneels[index] ?? 0) > 0.9;
      const { tool: held } = craftMoment(this.#workOf(index), this.#moment);
      tool.visible = busy && held !== null;
      if (!walker || !tool.visible) return;
      this.#crew.spotOn(index, 'right-forearm', FIST, tool.position);
      tool.rotation.y = walker.body.facing;
    });
    const fist = this.#crew.spotOn(this.#helper, 'left-forearm', FIST, this.#fist);
    const facing = this.#makers[this.#helper]?.body.facing ?? 0;
    const sway = Math.sin(this.#crew.clockOf(this.#helper) * 2.3) * 0.08;
    const side = this.#kind === 'carp' ? 1.25 : 0.35;
    this.#table.hand(this.#kind, this.#shown, fist, facing + side, sway);
    this.#holdMatch(fist, facing);
  }

  dispose(): void {
    this.#crew.dispose();
    this.#tones.dispose();
    this.#table.dispose();
    for (const { geometry } of [...this.#tools, this.#match, this.#flame]) geometry.dispose();
    this.#wood.dispose();
    this.#light.dispose();
  }

  /** How far the last step is in which they light its candle, 0 to 1; 0 before that. */
  get #lights(): number {
    const making = this.#craft?.making;
    return making?.place && making.laid === LANTERN_STEPS.length ? making.progress : 0;
  }

  /** How far the hand with the match is out over the mat. */
  get #reach(): number {
    const { struck, catches } = FAIR_CONFIG.craft;
    const back = smoothstep(this.#lights, catches + 0.06, catches + 0.28);
    return smoothstep(this.#lights, struck, catches - 0.08) * (1 - back);
  }

  /** The match burns from when it is struck until it is shaken out. */
  #holdMatch(fist: Readonly<Vector3>, facing: number): void {
    const { struck, catches } = FAIR_CONFIG.craft;
    const lights = this.#lights;
    this.#match.visible = lights > 0.06 && lights < 0.95;
    this.#flame.visible = lights > struck && lights < catches + 0.2;
    this.#match.position.copy(fist);
    this.#match.rotation.y = facing;
  }

  /** What one of them is at, in steps; now and then they sit back and look at it. */
  #workOf(index: number): number {
    const { step, takes } = WORK[index % WORK.length] ?? WORK[0];
    const round = (this.#crew.clockOf(index) % (takes * 1.5)) / takes;
    return step + Math.min(round, 1) * 0.999;
  }

  #nearest(x: number, z: number): number {
    let [found, closest] = [0, Infinity];
    this.#makers.forEach(({ body }, index) => {
      const away = body.awayFrom(x, z);
      if (away < closest && (this.#kneels[index] ?? 0) > 0.5) [found, closest] = [index, away];
    });
    return found;
  }

  readonly #pose = (index: number, pose: FolkPose): void => {
    const kneels = this.#kneels[index] ?? 0;
    const walker = this.#makers[index];
    if (kneels < 0.01 || !walker) return;
    const scale = this.#looks[index]?.scale ?? 1;
    const work = this.#work;
    Object.assign(work, pose);
    craftLantern(work, this.#workOf(index), scale);
    if (index === this.#helper) {
      const sway = Math.sin(this.#crew.clockOf(index) * 2.3);
      showLantern(work, this.#shown, sway);
      if (this.#lights > 0 && this.#craft) this.#lightIt(work, walker, scale, this.#craft.candle);
    }
    for (const joint of JOINTS) pose[joint] = lerp(pose[joint], work[joint], kneels);
  };

  /** Over the mat to the candle, wherever the lantern swings just now. */
  #lightIt(
    pose: FolkPose,
    { body }: Walker<'helps'>,
    scale: number,
    candle: Readonly<Vector3>,
  ): void {
    const [dx, dz] = [candle.x - body.x, candle.z - body.z];
    const [sin, cos] = [Math.sin(body.facing), Math.cos(body.facing)];
    const floor = this.#floor;
    this.#aim.set(
      (dx * cos - dz * sin) / scale - MATCH_HEAD.x,
      (candle.y - floor - UNDER.down - MATCH_HEAD.y) / scale,
      (dx * sin + dz * cos + UNDER.off - MATCH_HEAD.z) / scale,
    );
    const strikes = smoothstep(this.#lights, 0.12, FAIR_CONFIG.craft.struck);
    lightCandle(pose, this.#reach, strikes, this.#aim);
  }

  readonly #feeling = (index: number): ExpressionId => {
    if (index !== this.#helper || !this.#craft?.making.place)
      return Math.sin(this.#crew.clockOf(index) * 0.6) > 0.6 ? 'happy' : 'busy';
    if (this.#lights > 0 && this.#lights < FAIR_CONFIG.craft.catches) return 'focused';
    return 'happy';
  };
}
