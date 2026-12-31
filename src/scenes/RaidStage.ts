import { Group, Vector3, type Camera, type Object3D } from 'three';
import { isWithin, PLAY_OVER, type VillageHour } from '../data/evening';
import { createToneRamp } from '../game/entities/celShading';
import { DustPuffs } from '../game/entities/Effects/DustPuffs';
import { PointMarker } from '../game/entities/Hiding/PointMarker';
import type { PlayerAnimator } from '../game/entities/Player/PlayerAnimator';
import { HIP_HEIGHT } from '../game/entities/Player/playerRig';
import type { PlayerController } from '../game/entities/Player/PlayerController';
import { HarvestView } from '../game/entities/Raid/HarvestView';
import { RAID_BASKET, RaidBasket } from '../game/entities/Raid/RaidBasket';
import { RaidCrewView } from '../game/entities/Raid/RaidCrewView';
import type { Spot } from '../game/navigation/Spot';
import type { Fellow } from '../game/pastimes/group/Fellow';
import type { WaysHome } from '../game/pastimes/group/Homegoers';
import { passersOf } from '../game/pastimes/group/PassingBody';
import type { OnPastime } from '../game/pastimes/Pastime';
import { GardenRaid } from '../game/pastimes/raid/GardenRaid';
import type { RaidPlace } from '../game/pastimes/raid/RaidPlace';
import type { RaidRoom } from '../game/pastimes/raid/RaidTable';
import type { CollisionWorld } from '../game/physics/CollisionWorld';
import type { Hush } from '../game/systems/Hush';
import type { Passerby } from '../game/systems/Passerby';
import { createRandom } from '../utils/createRandom';
import { AT_ONCE, type Works } from '../utils/Works';
import { floorOf } from './floorOf';
import type { GameStage } from './GameStage';
import { MovingPosts } from './MovingPosts';

/** Fixes when bà Tám nods off, and what the children are after. */
const RAID_SEED = 79;
/** From farther away than this nobody sees what is ripe, or a line round it. */
const SIGHT = { drawn: 70, line: 26, shadow: 24 } as const;
/** Before the chest: so far from the hips. What one has in one's arms lies side by side there. */
const CHEST = { up: 0.27, ahead: 0.27 } as const;
const ASIDE = [0, -0.11, 0.11] as const;
/** The drop hangs over what can be picked, and higher over somebody who can be caught. */
const OVER = { ripe: 0.82, thief: 1.98 } as const;
/** Earth that flies when something comes out of it. */
const EARTH = { color: '#8A5A3A', count: 6, size: 0.13 } as const;
/** How far friends lean who carry something; how they do it is told, but not to this stage. */
const LEAN = 0.2;

export interface RaidStageSources {
  readonly place: RaidPlace;
  readonly world: CollisionWorld;
  readonly hush: Hush;
  readonly ways: WaysHome | null;
  readonly hour: () => VillageHour | null;
  readonly player: PlayerController;
  readonly animator: PlayerAnimator;
  readonly name: () => string;
  readonly seat: () => number | null;
  readonly room: RaidRoom | null;
  readonly fellows: () => readonly Fellow[];
  readonly emit: OnPastime;
  readonly onAlarm: (spot: Spot) => void;
  /** What does not have to be made in the same breath as the rest. */
  readonly works?: Works;
}

/**
 * Hái trộm rau in a scene: the game, bà Tám and the children, and everything ripe, on its bed or
 * in the arms of whoever runs off with it.
 */
export class RaidStage implements GameStage {
  readonly object: Object3D = new Group();
  readonly pastime: GardenRaid;
  readonly #sources: RaidStageSources;
  readonly #tones = createToneRamp();
  // Made before anybody looks, see `works`.
  #crew!: RaidCrewView;
  #harvest!: HarvestView;
  #basket!: RaidBasket;
  readonly #earth: DustPuffs;
  readonly #marker = new PointMarker();
  readonly #posts: MovingPosts;
  /** The children and bà Tám, for a bicycle that rings: she sleeps through it. */
  readonly passersby: readonly Passerby[];
  readonly #floorAt: (x: number, z: number) => number;
  readonly #middle: Vector3;
  readonly #at = new Vector3();
  /** What everybody had in their arms a step ago, by whoever has it. */
  #loads = new Map<number, number>();

  constructor(sources: RaidStageSources) {
    this.#sources = sources;
    const { place, world, hush, ways } = sources;
    this.#floorAt = floorOf(world);
    const random = createRandom(RAID_SEED);
    this.pastime = new GardenRaid({
      ...{ place, world, random, open: () => this.#open },
      ...{ seat: sources.seat, name: sources.name, room: sources.room, emit: sources.emit },
      ...{ fellows: sources.fellows, onAlarm: sources.onAlarm },
      ...{ hush, ways },
    });
    const { crew } = this.pastime;
    const { works = AT_ONCE } = sources;
    works.soon(() => {
      this.#crew = new RaidCrewView(
        crew,
        place.bench.height,
        this.#tones,
        this.#floorAt,
        (who) => this.#isLaden(who),
        this.pastime.homegoers,
      );
      this.object.add(this.#crew.object);
    });
    const { basket } = place;
    const floor = this.#floorAt(basket.x, basket.z);
    const top = new Vector3(basket.x, floor + RAID_BASKET.height, basket.z);
    works.soon(() => {
      this.#harvest = new HarvestView(place.ripe, top, this.#tones);
      this.object.add(this.#harvest.object);
    });
    works.soon(() => {
      this.#basket = new RaidBasket(basket, floor, this.#tones);
      this.object.add(this.#basket.object);
    });
    this.#earth = new DustPuffs(random, EARTH.color);
    const { minX, maxX, minZ, maxZ } = place.ground;
    this.#middle = new Vector3((minX + maxX) / 2, 0, (minZ + maxZ) / 2);
    this.#posts = new MovingPosts(world, place.ground, crew.kids.length + 1);
    this.passersby = passersOf<string>([...crew.kids, crew.granny], {
      ...{ seed: RAID_SEED, floorAt: this.#floorAt },
      gone: (index) => this.pastime.homegoers.isGone(index),
      ease: { dozing: null, waking: 'rooted', picking: 'settled' },
    });
    world.addMover(
      {
        kind: 'cylinder',
        ...{ x: basket.x, z: basket.z, radius: RAID_BASKET.radius * 0.94 },
        ...{ minY: floor, maxY: floor + RAID_BASKET.height },
      },
      place.ground,
    );
    this.object.name = 'raid-stage';
    this.object.add(this.#earth.object, this.#marker.object);
  }

  setOutlineDistance(distance: number): void {
    this.#crew.setOutlineDistance(distance);
  }

  /** One simulation step, after that of the pastime. */
  step(dt: number): void {
    const { crew, homegoers } = this.pastime;
    this.#earth.step(dt);
    this.#crew.step(dt);
    this.#harvest.step(dt);
    [...crew.kids, crew.granny].forEach(({ body, mood }, index) => {
      // Whoever sits on the bed is no more in the way than the bed is.
      const sits = mood === 'dozing' || mood === 'waking';
      const stands = !homegoers.isGone(index) && mood !== 'running' && !sits;
      this.#posts.put(index, body, stands);
    });
    this.#follow();
  }

  update(): void {
    this.#earth.update();
  }

  /** Shows it all, as far as the camera sees it. Call after it has been placed. */
  cull(alpha: number, time: number, camera: Camera): void {
    const { pastime } = this;
    this.#crew.update(alpha, camera, (index) => pastime.homegoers.isGone(index));
    const away = this.#middle.distanceTo(camera.position);
    this.#harvest.object.visible = away < SIGHT.drawn;
    if (this.#harvest.object.visible) {
      this.#carry(alpha);
      this.#harvest.update(this.#floorAt);
      this.#harvest.setDetail(away < SIGHT.line, away < SIGHT.shadow);
    }
    const { mark, line, state } = pastime;
    // It stays full while they jump for joy, until the next round.
    this.#basket.fill(state ? state.basket / Math.max(state.goal, 1) : 0);
    const facing = mark ? Math.atan2(camera.position.x - mark.x, camera.position.z - mark.z) : 0;
    const floor = mark ? this.#floorAt(mark.x, mark.z) : 0;
    this.#marker.update(mark, floor, time, facing, line === 'guard' ? OVER.thief : OVER.ripe);
  }

  describe(info: Record<string, number | string | boolean>): void {
    const { pastime } = this;
    const { crew, board, state } = pastime;
    info['raid.phase'] = board?.phase ?? '';
    info['raid.left'] = board?.seconds ?? 0;
    info['raid.role'] = board?.roster.find(({ me }) => me)?.role ?? '';
    info['raid.basket'] = state?.basket ?? 0;
    info['raid.load'] = pastime.load;
    info['raid.granny'] = crew.granny.mood;
    info['raid.kids'] = crew.kids.map(({ mood }) => mood).join(' ');
    info['raid.spots'] = [...crew.kids, crew.granny]
      .map(({ body }) => `${body.x.toFixed(1)},${body.z.toFixed(1)}`)
      .join(' ');
  }

  dispose(): void {
    this.#crew.dispose();
    this.#tones.dispose();
  }

  get #open(): boolean {
    const { hush, hour } = this.#sources;
    return !hush.asleep && !hush.storm && !isWithin(PLAY_OVER, hour());
  }

  #isLaden(who: number): boolean {
    return (
      this.pastime.state?.players.some((one) => one.who === who && one.load.length > 0) === true
    );
  }

  /** What was picked, dropped, or has grown again since the last step. */
  #follow(): void {
    const { state } = this.pastime;
    const { ripe } = this.#sources.place;
    const loads = new Map<number, number>();
    for (const { who, load } of state?.players ?? []) for (const what of load) loads.set(what, who);
    for (const [what, who] of this.#loads) {
      if (loads.has(what)) continue;
      const caught = state?.players.find((one) => one.who === who)?.role === 'sorry';
      this.#harvest.release(what, caught);
    }
    for (const what of loads.keys()) {
      const spot = ripe[what];
      if (spot && !this.#loads.has(what))
        this.#earth.burst(spot.x, spot.y + 0.05, spot.z, EARTH.count, EARTH.size);
    }
    this.#loads = loads;
    ripe.forEach((_, index) => {
      if (state?.bare.includes(index) !== true) this.#harvest.grow(index);
    });
  }

  /** Whatever somebody has in their arms goes where they go. */
  #carry(alpha: number): void {
    const { state, crew } = this.pastime;
    const { player, animator, seat, fellows } = this.#sources;
    const self = seat() ?? 0;
    for (const { who, load } of state?.players ?? []) {
      if (load.length === 0) continue;
      const kid = crew.kids.findIndex((one) => one.who === who);
      const fellow = fellows().find((one) => one.seat === who);
      let yaw: number;
      if (kid >= 0) {
        this.#crew.chestOf(kid, this.#at);
        yaw = crew.kids[kid]?.body.facing ?? 0;
      } else if (who === self) {
        this.#at.lerpVectors(player.previousPosition, player.position, alpha);
        yaw = player.facingAt(alpha);
        this.#toChest(yaw, animator.pose.lean, animator.pose.bob);
      } else if (fellow) {
        this.#at.set(fellow.feet.x, this.#floorAt(fellow.feet.x, fellow.feet.z), fellow.feet.z);
        ({ yaw } = fellow);
        this.#toChest(yaw, LEAN, 0);
      } else continue;
      this.#spread(load, yaw);
    }
  }

  /** From the feet up to where the arms hold something, in somebody who leans forward. */
  #toChest(yaw: number, lean: number, bob: number): void {
    const { up, ahead } = CHEST;
    const [sin, cos] = [Math.sin(lean), Math.cos(lean)];
    const forward = up * sin + ahead * cos;
    this.#at.y += HIP_HEIGHT + bob + up * cos - ahead * sin;
    this.#at.x -= Math.sin(yaw) * forward;
    this.#at.z -= Math.cos(yaw) * forward;
  }

  /** One before the chest, and the others to its left and right. */
  #spread(load: readonly number[], yaw: number): void {
    const { x, y, z } = this.#at;
    load.forEach((what, index) => {
      const aside = load.length > 1 ? (ASIDE[(index + 1) % 3] ?? 0) : 0;
      const raised = index === 2 ? 0.08 : 0;
      this.#at.set(x + Math.cos(yaw) * aside, y - 0.06 + raised, z - Math.sin(yaw) * aside);
      this.#harvest.hold(what, this.#at, yaw);
    });
    this.#at.set(x, y, z);
  }
}
