import { Group, MathUtils, Mesh, MeshLambertMaterial, Vector3, type Camera } from 'three';
import { TOFU_CONFIG as CONFIG } from '../../data/chances';
import { createFolkLook, FOLK_CONFIG, type FolkPlacement } from '../../data/folk';
import type { PlayerPose } from '../../game/entities/Player/PlayerAnimator';
import { createLowStool, createTofuPole, TOFU_POLE } from '../../game/entities/Chances/props';
import { createToneRamp } from '../../game/entities/celShading';
import { wrapAngle, type Visitor } from '../../game/entities/Fauna/AnimalBody';
import { FigureCrew } from '../../game/entities/Figure/FigureCrew';
import { Folk } from '../../game/entities/Folk/Folk';
import { folkMember } from '../../game/entities/Folk/folkFace';
import { feelingOf } from '../../game/entities/Folk/folkFeelings';
import { createFolkPose, poseFolk } from '../../game/entities/Folk/folkPoses';
import { FeastView } from '../../game/entities/Pastimes/FeastView';
import type { Footing, Footway } from '../../game/navigation/Footway';
import type { HomeRoads } from '../../game/navigation/HomeRoads';
import type { Spot } from '../../game/navigation/Spot';
import type { Lie } from '../../game/pastimes/chances/Loose';
import { TofuBuying } from '../../game/pastimes/chances/TofuBuying';
import type { Exchange } from '../../game/pastimes/Exchange';
import type { OnPastime } from '../../game/pastimes/Pastime';
import type { CollisionWorld } from '../../game/physics/CollisionWorld';
import type { BoxSolid } from '../../game/physics/Solid';
import type { Chance } from '../../game/systems/Chances';
import type { Passerby } from '../../game/systems/Passerby';
import type { Purse } from '../../game/systems/Purse';
import type { Voices } from '../../game/systems/Voices';
import { mergeColoredParts } from '../../utils/mergeColoredParts';
import type { LifePart } from './LifePart';

/** The same woman, on her way with the pole on her shoulder, and with the ladle in her hand. */
const SELLER = {
  ...{ x: 0, z: 0, yaw: 0, seed: 4, hat: 'leaf' },
} as const satisfies Partial<FolkPlacement>;
const WALKS: FolkPlacement = { ...SELLER, task: 'carry', hold: 'none' };
const LADLES: FolkPlacement = { ...SELLER, task: 'cook', hold: 'ladle' };
/** The pole lies on her shoulder: so far up and to the right, before she is scaled. */
/** Her cry lasts so long. */
const CRY = 2.2;
const SHOULDER = { up: 0.82, aside: 0.13 } as const;
/**
 * Put down, the pole lies across before her: so far ahead, and so far aside that the pot is in
 * front of her; beyond it are the place where one pays, and the stool.
 */
const LAID = { ahead: 0.56, aside: TOFU_POLE.apart } as const;
const COUNTER = 1.3;
const STOOL = { ahead: 1.42, aside: 0.62, height: 0.27 } as const;
const HALF = { x: 0.24, z: 0.84, height: 0.42 } as const;
/** All that has to stand level, ahead of her and to her right: herself, the pots, the two places. */
const FOOTPRINT: readonly (readonly [ahead: number, right: number])[] = [
  ...([
    [0, 0],
    [LAID.ahead, 0],
    [LAID.ahead, LAID.aside * 2],
  ] as const),
  ...([
    [COUNTER, 0],
    [STOOL.ahead, -STOOL.aside],
    [STOOL.ahead + 0.7, -STOOL.aside],
  ] as const),
];
const SUNK = -60;
/** She waits for whoever stands in her way. */
const ROOM = 0.95;
/** Round whoever does not make way she goes, this quickly, and sees them from so far off. */
const ROUND = { pace: 1.4, from: 2.1, past: 0.5, slim: 0.3 } as const;
const FOOT = 0.1;
/** Pots, stool and whoever sits there stand level: no edge of a ditch, and no kerb. */
const EVEN = 0.1;
const SEEN = 70;
/** So much longer she looks at whoever eats, in seconds. */
const LOOKS_ON = 0.4;

type Phase = 'away' | 'comes' | 'sets' | 'stays' | 'lifts' | 'leaves';
type MovingBox = { -readonly [Key in keyof BoxSolid]: BoxSolid[Key] };

export interface TofuStageSources {
  /** By which she comes and goes; without any she never comes. */
  readonly roads: HomeRoads | null;
  readonly world: CollisionWorld;
  readonly lie: Lie;
  readonly player: Visitor & {
    readonly position: Vector3;
    readonly facingAt: (alpha: number) => number;
  };
  readonly pose: PlayerPose;
  readonly sees: (x: number, z: number) => boolean;
  readonly purse: Purse;
  readonly exchange: Exchange;
  readonly random: () => number;
  readonly voices: Voices;
  /** She knocks her ladle against the pot, over there. */
  readonly onCall: (spot: Spot) => void;
  readonly emit: OnPastime;
}

/**
 * Gánh tàu hũ: a woman with two pots on a shoulder pole comes along the lanes to where the player
 * is, puts them down, and sells tofu in ginger syrup; and after a while she goes on her way.
 */
export class TofuStage implements LifePart, Chance {
  readonly id = 'tofu';
  readonly object = new Group();
  readonly pastimes: readonly [TofuBuying];
  /** She walks in the road like anybody else, and makes way in it for a bicycle that rings. */
  readonly passersby: readonly Passerby[];
  readonly #sources: TofuStageSources;
  readonly #walker: Folk;
  readonly #keeper: Folk;
  readonly #tones = createToneRamp();
  readonly #crew: FigureCrew;
  readonly #scale: number;
  readonly #pole: Mesh;
  readonly #stool: Mesh;
  readonly #bowl: FeastView;
  readonly #solid: MovingBox;
  readonly #where = new Vector3();
  readonly #pose = createFolkPose();
  readonly #footing: Footing = { x: 0, z: 0, yaw: 0 };
  readonly #stop = { x: 0, z: 0, yaw: 0 };
  #phase: Phase = 'away';
  #way: Footway | null = null;
  /** How far she is from where she stops, and how far to the right of her way she goes. */
  #left = 0;
  #aside = 0;
  #clock = 0;
  #untilCall = 0;
  /** How much of the pole is on the ground, from 0 to 1; and how high that is. */
  #down = 0;
  #floor = 0;
  /** What she stood on a step ago; null when she has only just come. */
  #tread: number | null = null;

  constructor(sources: TofuStageSources) {
    this.#sources = sources;
    const { random, lie, purse, exchange, emit, world } = sources;
    this.pastimes = [new TofuBuying(purse, exchange, emit)];
    // From where she is up one step and no more: so she goes over a slab, and not through the ditch.
    const heightAt = (x: number, z: number): number =>
      this.#tread === null
        ? lie.floorAt(x, z)
        : world.groundHeight(x, z, FOOT, this.#tread + FOLK_CONFIG.step);
    this.#walker = new Folk(WALKS, random, heightAt);
    this.#keeper = new Folk(LADLES, random, heightAt);
    this.passersby = [this.#walker, this.#keeper];
    const members = [WALKS, LADLES].map((placement) => folkMember(createFolkLook(placement)));
    this.#scale = members[0]?.scale ?? 1;
    this.#crew = new FigureCrew('tofu-seller', members, this.#tones);
    const paint = new MeshLambertMaterial({ vertexColors: true });
    const show = (parts: Parameters<typeof mergeColoredParts>[0], name: string): Mesh => {
      const mesh = new Mesh(mergeColoredParts(parts), paint);
      mesh.castShadow = true;
      mesh.name = name;
      return mesh;
    };
    this.#pole = show(createTofuPole(), 'tofu-pole');
    this.#stool = show(createLowStool(STOOL.height), 'tofu-stool');
    this.#bowl = new FeastView(this.pastimes[0].meal, undefined, 'spoon');
    this.object.name = 'tofu';
    this.object.add(this.#crew.object, this.#pole, this.#stool, this.#bowl.object);
    this.object.visible = false;
    this.#solid = {
      ...{ kind: 'box', x: 0, z: 0, yaw: 0, halfX: HALF.x, halfZ: HALF.z },
      ...{ minY: SUNK, maxY: SUNK + HALF.height, unseen: true },
    };
    world.addMover(this.#solid, around(0, 0));
    this.#walker.home = this.#keeper.home = true;
  }

  get on(): boolean {
    return this.#phase !== 'away';
  }

  /** Whoever pays her deals with her. */
  get seller(): Folk {
    return this.#keeper;
  }

  begin(): boolean {
    const { roads, player, random } = this.#sources;
    if (this.on || !roads) return false;
    const stop = this.#placeNear(player);
    const trip = stop && roads.leadHome(stop, random, () => 0);
    if (!stop || !trip) return false;
    const from = this.#unseen(trip.way);
    if (from === null) return false;
    [this.#stop.x, this.#stop.z] = [stop.x, stop.z];
    this.#way = trip.way;
    this.#left = from;
    [this.#down, this.#untilCall, this.#aside] = [0, 1.5, 0];
    this.#enter('comes');
    this.#walker.home = false;
    this.#tread = null;
    const { x, z } = this.#at(from);
    this.#walker.appear(x, z, this.#footing.yaw + Math.PI);
    return true;
  }

  step(dt: number): void {
    if (this.#phase === 'away') return;
    const { player } = this.#sources;
    // Out of a bicycle's way first; then she goes on with it.
    if (this.passersby.every(({ aside }) => !aside.active)) this.#goOn(dt);
    const { x, z, yaw } = this.#stop;
    this.#keeper.lead(x, z, yaw);
    this.#walker.update(dt, player);
    this.#tread = this.#walker.y;
    this.#keeper.update(dt, player);
  }

  #goOn(dt: number): void {
    this.#clock += dt;
    const { player } = this.#sources;
    switch (this.#phase) {
      case 'away':
        break;
      case 'comes':
        this.#walk(dt, -1);
        this.#call(dt, this.#walker);
        if (this.#left <= 0) this.#arrive();
        break;
      case 'sets':
        this.#down = Math.min(this.#down + dt / CONFIG.setsDown, 1);
        if (this.#down >= 1) this.#sell();
        break;
      case 'stays': {
        const [buying] = this.pastimes;
        this.#call(dt, this.#keeper);
        if (buying.active) this.#clock = Math.min(this.#clock, CONFIG.stays / 2);
        // She ladles it out, and then looks on how it tastes.
        if (buying.meal.active && buying.meal.phase !== 'serving') this.#keeper.listen(LOOKS_ON);
        const alone = Math.hypot(player.x - this.#stop.x, player.z - this.#stop.z) > CONFIG.gone;
        if (this.#clock >= CONFIG.stays || (alone && this.#clock > CONFIG.stays / 3)) this.#pack();
        break;
      }
      case 'lifts':
        this.#down = Math.max(this.#down - dt / CONFIG.setsDown, 0);
        if (this.#down <= 0) this.#enter('leaves');
        break;
      case 'leaves':
        this.#walk(dt, 1);
        if (this.#isGone()) this.#vanish();
        break;
    }
  }

  update(alpha: number, time: number): void {
    const { player, pose } = this.#sources;
    this.#bowl.update(player.position, player.facingAt(alpha), pose);
    this.object.visible = this.on;
    if (!this.on) return;
    const stands = this.#phase === 'stays';
    this.#show(0, stands ? null : this.#walker, alpha, time);
    this.#show(1, stands ? this.#keeper : null, alpha, time);
    this.#layPole(stands ? this.#keeper : this.#walker, alpha);
    const { x, z, yaw } = this.#stop;
    const spot = ahead(x, z, yaw, STOOL.ahead, -STOOL.aside);
    this.#stool.position.set(spot.x, this.#floor, spot.z);
    this.#stool.rotation.y = yaw + 0.3;
    this.#stool.scale.setScalar(Math.max(this.#down * 2 - 1, 0.001));
    this.#stool.visible = this.#down > 0.5;
  }

  cull(camera: Camera): void {
    const { x, y, z } = this.#walker;
    this.object.visible &&= camera.position.distanceTo(this.#where.set(x, y, z)) < SEEN;
  }

  describe(info: Record<string, number | string | boolean>): void {
    info['tofu.phase'] = this.#phase;
    info['tofu.x'] = this.#stop.x;
    info['tofu.z'] = this.#stop.z;
  }

  reset(): void {
    this.#vanish();
  }

  dispose(): void {
    this.#crew.dispose();
    this.#tones.dispose();
  }

  #enter(phase: Phase): void {
    this.#phase = phase;
    this.#clock = 0;
  }

  /** Somewhere before the player with room for all of it, where the ground is level. */
  #placeNear({ x, z }: Spot): Spot | null {
    const { random, lie } = this.#sources;
    const floor = lie.floorAt(x, z);
    const first = random() * Math.PI * 2;
    for (const far of [CONFIG.stops.most, CONFIG.stops.least, 4.6])
      for (let way = 0; way < 12; way += 1) {
        const angle = first + (way / 12) * Math.PI * 2;
        const spot = { x: x + Math.cos(angle) * far, z: z + Math.sin(angle) * far };
        // Room for her behind the pots, and for whoever sits before them.
        const middle = {
          x: spot.x - Math.cos(angle) * 0.7,
          z: spot.z - Math.sin(angle) * 0.7,
        };
        if (!lie.isFree(middle.x, middle.z, CONFIG.room, floor)) continue;
        if (this.#isEven(spot, Math.atan2(spot.x - x, spot.z - z), floor)) return spot;
      }
    return null;
  }

  /** Whether everything of hers would stand as high as the player does. */
  #isEven({ x, z }: Spot, yaw: number, floor: number): boolean {
    const { lie } = this.#sources;
    return FOOTPRINT.every(([far, right]) => {
      const spot = ahead(x, z, yaw, far, right);
      return Math.abs(lie.floorAt(spot.x, spot.z) - floor) < EVEN;
    });
  }

  /** How far along the way she can appear with nobody seeing it; null if nowhere. */
  #unseen(way: Footway): number | null {
    const { sees } = this.#sources;
    const { least, most } = CONFIG.from;
    for (let far = Math.min(most, way.length); far >= least; far -= 2) {
      const { x, z } = this.#at(far, way);
      if (!sees(x, z)) return far;
    }
    return null;
  }

  #at(far: number, way = this.#way): Footing {
    way?.at(far, this.#footing);
    return this.#footing;
  }

  #walk(dt: number, way: 1 | -1): void {
    const { player } = this.#sources;
    const here = this.#at(this.#left);
    const heading = way > 0 ? here.yaw : here.yaw + Math.PI;
    const [dx, dz] = [player.x - here.x, player.z - here.z];
    const right = Math.cos(heading) * dx - Math.sin(heading) * dz;
    const before = -Math.sin(heading) * dx - Math.cos(heading) * dz;
    const meets = before > -ROUND.past && before < ROUND.from && Math.abs(right) < ROOM;
    const goal = meets ? this.#sideOf(here, heading, right) : 0;
    const pace = ROUND.pace * dt;
    this.#aside += MathUtils.clamp(goal - this.#aside, -pace, pace);
    const blocked = before > 0 && before < ROOM && Math.abs(right - this.#aside) < ROOM * 0.9;
    if (!blocked) this.#left = Math.max(this.#left + CONFIG.walk * dt * way, 0);
    const { x, z } = this.#at(this.#left);
    // She turns round corners, and does not jerk round them.
    const turn = MathUtils.clamp(wrapAngle(heading - this.#walker.yaw), -5 * dt, 5 * dt);
    const [toX, toZ] = [x + Math.cos(heading) * this.#aside, z - Math.sin(heading) * this.#aside];
    this.#walker.lead(toX, toZ, this.#walker.yaw + turn);
  }

  /** How far to the right she passes somebody who is `right` of her way; 0 if there is no room. */
  #sideOf({ x, z }: Footing, heading: number, right: number): number {
    const { lie } = this.#sources;
    const floor = this.#walker.y;
    const sides = right > 0 ? [right - ROOM, right + ROOM] : [right + ROOM, right - ROOM];
    const free = sides.find((side) =>
      lie.isFree(x + Math.cos(heading) * side, z - Math.sin(heading) * side, ROUND.slim, floor),
    );
    return free ?? 0;
  }

  /** She turns to the player, and lets the pole down. */
  #arrive(): void {
    const { player, world, lie } = this.#sources;
    const stop = this.#stop;
    stop.yaw = Math.atan2(stop.x - player.x, stop.z - player.z);
    this.#walker.appear(stop.x, stop.z, stop.yaw);
    const { x, z } = ahead(stop.x, stop.z, stop.yaw, LAID.ahead, LAID.aside);
    // Looked for before her pots are solid: nothing stands on itself.
    const y = lie.floorAt(x, z);
    this.#floor = y;
    world.moveMover(this.#solid, around(x, z));
    [this.#solid.x, this.#solid.z, this.#solid.yaw] = [x, z, stop.yaw + Math.PI / 2];
    [this.#solid.minY, this.#solid.maxY] = [y, y + HALF.height];
    this.#enter('sets');
  }

  #sell(): void {
    const { voices } = this.#sources;
    const { x, z, yaw } = this.#stop;
    const floor = this.#floor;
    this.#enter('stays');
    this.#keeper.home = false;
    this.#keeper.appear(x, z, yaw);
    const facing = yaw + Math.PI;
    const counter = ahead(x, z, yaw, COUNTER, 0);
    const stool = ahead(x, z, yaw, STOOL.ahead, -STOOL.aside);
    const pot = ahead(x, z, yaw, LAID.ahead, 0);
    this.pastimes[0].open({
      ...counter,
      seller: this.#keeper,
      counter: {
        ...counter,
        ...{ yaw: facing, floor, height: 0, standing: true },
      },
      stool: {
        ...stool,
        ...{ yaw: facing, floor, height: STOOL.height },
        table: { ...pot, y: floor + 0.34, ring: 0 },
      },
    });
    voices.say({ who: 'hang', line: 'tofu', tone: 'kind' }, CONFIG.said);
  }

  #pack(): void {
    const { voices } = this.#sources;
    const { x, z, yaw } = this.#stop;
    if (this.pastimes[0].line === 'eaten')
      voices.say({ who: 'hang', line: 'tofu-eaten', tone: 'kind' }, CONFIG.said);
    this.pastimes[0].close();
    this.#keeper.home = true;
    this.#walker.appear(x, z, yaw);
    this.#sink();
    this.#enter('lifts');
  }

  #isGone(): boolean {
    const { player, sees } = this.#sources;
    const { x, z } = this.#walker;
    if (this.#left >= (this.#way?.length ?? 0)) return true;
    return Math.hypot(player.x - x, player.z - z) > CONFIG.gone / 2 && !sees(x, z);
  }

  #vanish(): void {
    this.pastimes[0].close();
    this.#walker.home = this.#keeper.home = true;
    this.#way = null;
    this.#sink();
    this.#enter('away');
  }

  #sink(): void {
    [this.#solid.minY, this.#solid.maxY] = [SUNK, SUNK + HALF.height];
  }

  /** The ladle against the pot: here I am. */
  #call(dt: number, spot: Spot): void {
    this.#untilCall -= dt;
    if (this.#untilCall > 0 || this.pastimes[0].active) return;
    this.#untilCall = CONFIG.calls;
    this.#sources.onCall(spot);
  }

  #show(index: number, person: Folk | null, alpha: number, time: number): void {
    if (!person) {
      this.#crew.hide(index);
      return;
    }
    const { lerp } = MathUtils;
    const yaw = person.previousYaw + wrapAngle(person.yaw - person.previousYaw) * alpha;
    this.#crew.place(
      index,
      lerp(person.previousX, person.x, alpha),
      lerp(person.previousY, person.y, alpha),
      lerp(person.previousZ, person.z, alpha),
      yaw,
    );
    poseFolk(person, this.#pose, time);
    // Bent over the pot on the ground.
    if (index === 1) this.#pose.lean += 0.42 * (1 - person.heed);
    this.#crew.pose(index, this.#pose);
    // Tàu hũ đâyyy!
    const calls = CONFIG.calls - this.#untilCall < CRY;
    this.#crew.feel(index, calls ? 'singing' : feelingOf(person), time);
  }

  /** On her shoulder, on the ground before her, or on its way from one to the other. */
  #layPole(person: Folk, alpha: number): void {
    const { lerp, smoothstep } = MathUtils;
    const down = smoothstep(this.#down, 0, 1);
    const [x, z] = [
      lerp(person.previousX, person.x, alpha),
      lerp(person.previousZ, person.z, alpha),
    ];
    const { up, aside } = SHOULDER;
    const bounce = Math.abs(Math.sin(person.stride)) * 0.03 * person.pace;
    const carried = ahead(x, z, person.yaw, 0, aside * this.#scale);
    const laid = ahead(this.#stop.x, this.#stop.z, this.#stop.yaw, LAID.ahead, LAID.aside);
    const shoulder = person.y + up * this.#scale - TOFU_POLE.height + bounce;
    this.#pole.position.set(
      lerp(carried.x, laid.x, down),
      lerp(shoulder, this.#floor, down),
      lerp(carried.z, laid.z, down),
    );
    this.#pole.rotation.y = person.yaw + (Math.PI / 2) * down;
  }
}

/** So far ahead of a spot, and so far to the right of it, for whoever faces `yaw` there. */
function ahead(x: number, z: number, yaw: number, far: number, right: number): Spot {
  const [sin, cos] = [Math.sin(yaw), Math.cos(yaw)];
  return { x: x - sin * far + cos * right, z: z - cos * far - sin * right };
}

function around(
  x: number,
  z: number,
): {
  readonly minX: number;
  readonly maxX: number;
  readonly minZ: number;
  readonly maxZ: number;
} {
  return { minX: x, maxX: x, minZ: z, maxZ: z };
}
