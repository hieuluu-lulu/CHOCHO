import { Group, type Camera, type Object3D } from 'three';
import { KID_COUNT } from '../../shared/hideAndSeek';
import { SEAT_COUNT } from '../../shared/village';
import { FOLK_CONFIG } from '../data/folk';
import { createToneRamp } from '../game/entities/celShading';
import { DustPuffs } from '../game/entities/Effects/DustPuffs';
import type { Visitor } from '../game/entities/Fauna/AnimalBody';
import type { Folk } from '../game/entities/Folk/Folk';
import { GuiseFigure } from '../game/entities/Hiding/GuiseFigure';
import { KidTeamView } from '../game/entities/Hiding/KidTeamView';
import { PointMarker } from '../game/entities/Hiding/PointMarker';
import type { PlayerController } from '../game/entities/Player/PlayerController';
import type { Spot } from '../game/navigation/Spot';
import { HideAndSeek, type HideFellow } from '../game/pastimes/hiding/HideAndSeek';
import type { HidePlace } from '../game/pastimes/hiding/HidePlace';
import type { HideRoom } from '../game/pastimes/hiding/HideTable';
import type { OnPastime } from '../game/pastimes/Pastime';
import type { CollisionWorld } from '../game/physics/CollisionWorld';
import type { CylinderSolid } from '../game/physics/Solid';
import type { Hush } from '../game/systems/Hush';
import { createRandom } from '../utils/createRandom';

/** Fixes where the children hide, and how a child looks for somebody. */
const HIDE_SEED = 73;
/** With fewer of them than this at the market there is nobody to hide among. */
const CROWDED = 0.6;
/** What flies up when somebody changes their clothes in a hurry. */
const PUFF = { color: '#F4ECD8', count: 11, size: 0.34 } as const;
/** So far under the ground is the body of somebody who is not there. */
const NOWHERE = -500;
/** Nobody waves at themselves: the player's own figure is told that nobody is about. */
const NOBODY: Visitor = { x: 1e4, z: 1e4, facing: 0, speed: 0, riding: false };
const FLOOR = 0.6;

type MovingCylinder = { -readonly [Key in keyof CylinderSolid]: CylinderSolid[Key] };

/** Somebody else in the room, and the way they face. */
export interface HideFigure extends HideFellow {
  readonly yaw: number;
}

export interface HideStageSources {
  readonly place: HidePlace;
  readonly world: CollisionWorld;
  /** Everybody in fields and streets; those of the market are picked out here. */
  readonly folk: readonly Folk[];
  readonly hush: Hush;
  readonly player: PlayerController;
  readonly name: () => string;
  readonly seat: () => number | null;
  readonly room: HideRoom | null;
  readonly fellows: () => readonly HideFigure[];
  readonly emit: OnPastime;
  readonly onToot: (spot: Spot) => void;
}

/**
 * Trốn tìm in a scene: the game, the children who play along, and everybody who passes themselves
 * off as somebody of the market, the player among them.
 */
export class HideStage {
  readonly pastime: HideAndSeek;
  readonly #sources: HideStageSources;
  readonly #object = new Group();
  readonly #tones = createToneRamp();
  readonly #crowd: readonly Folk[];
  readonly #kids: KidTeamView;
  readonly #own: GuiseFigure;
  readonly #fellows = new Map<number, GuiseFigure>();
  readonly #puffs: DustPuffs;
  readonly #marker = new PointMarker();
  readonly #solids: readonly MovingCylinder[];
  #open = true;
  #worn = 0;
  #facing = 0;

  constructor(sources: HideStageSources) {
    this.#sources = sources;
    const { place, world, player, hush, folk } = sources;
    const { minX, maxX, minZ, maxZ } = place.bounds;
    this.#crowd = folk.filter(({ placement: { x, z, task } }) => {
      const inside = x > minX && x < maxX && z > minZ && z < maxZ;
      return inside && task !== 'sleep';
    });
    const random = createRandom(HIDE_SEED);
    this.#puffs = new DustPuffs(random, PUFF.color);
    this.pastime = new HideAndSeek({
      ...{ place, world, random, crowd: this.#crowd },
      ...{ seat: sources.seat, name: sources.name, room: sources.room, emit: sources.emit },
      ...{ fellows: sources.fellows, onToot: sources.onToot },
      open: () => this.#open,
      sees: (x, z) => hush.sees(x, z),
      onPuff: (spot) => {
        this.#puff(spot);
      },
    });
    this.#kids = new KidTeamView(this.pastime.team.kids, this.#tones, this.#floorAt);
    this.#own = new GuiseFigure(this.#tones, () => player.position.y);
    this.#solids = Array.from({ length: KID_COUNT + SEAT_COUNT }, () => ({
      kind: 'cylinder',
      ...{ x: minX, z: minZ, radius: FOLK_CONFIG.radius },
      ...{ minY: NOWHERE, maxY: NOWHERE + FOLK_CONFIG.height, unseen: true },
    }));
    for (const solid of this.#solids) world.addMover(solid, place.bounds);
    this.#object.name = 'hide-stage';
    this.#object.add(this.#kids.object, this.#own.object, this.#puffs.object, this.#marker.object);
  }

  get object(): Object3D {
    return this.#object;
  }

  /** As whom the player goes now; 0 for themselves. */
  get guise(): number {
    return this.pastime.guise;
  }

  /** Whether the player must not be told where somebody is, or who they are. */
  hidesFrom(seat: number): boolean {
    return this.pastime.hidesFrom(seat);
  }

  setOutlineDistance(distance: number): void {
    this.#kids.setOutlineDistance(distance);
  }

  /** One simulation step, after that of the pastime. */
  step(dt: number): void {
    const { player, fellows } = this.#sources;
    const present = this.#crowd.filter((folk) => folk.atWork).length;
    this.#open = present >= this.#crowd.length * CROWDED;
    this.#puffs.step(dt);
    const { x, z } = player.position;
    const visitor = { x, z, facing: player.facing, speed: player.horizontalSpeed, riding: false };
    this.#kids.step(dt, visitor);
    const { guise } = this;
    if (guise !== this.#worn) this.#puff(player.position);
    this.#worn = guise;
    this.#own.step(dt, guise, { x, z, yaw: player.facing }, NOBODY);
    this.#dressFellows(dt, fellows(), visitor);
    this.#standInTheWay(fellows());
  }

  /** Shows it all between the last two steps. */
  update(alpha: number, time: number): void {
    this.#own.update(alpha, time);
    for (const figure of this.#fellows.values()) figure.update(alpha, time);
    this.#puffs.update();
  }

  /** Leaves out what the camera cannot see. Call after it has been placed. */
  cull(alpha: number, time: number, camera: Camera): void {
    this.#kids.update(alpha, time, camera, this.pastime.deserted);
    const { mark } = this.pastime;
    // A drop is flat: it shows its face to whoever looks.
    if (mark) this.#facing = Math.atan2(camera.position.x - mark.x, camera.position.z - mark.z);
    this.#marker.update(mark, mark ? this.#floorAt(mark.x, mark.z) : 0, time, this.#facing);
  }

  describe(info: Record<string, number | string | boolean>): void {
    const { pastime } = this;
    info['hide.phase'] = pastime.board?.phase ?? '';
    info['hide.left'] = pastime.board?.seconds ?? 0;
    info['hide.role'] = pastime.board?.roster.find(({ me }) => me)?.role ?? '';
    info['hide.guise'] = pastime.guise;
    info['hide.found'] = pastime.count ?? 0;
    info['hide.kids'] = pastime.team.kids.map(({ mood }) => mood).join(' ');
    info['hide.spots'] = pastime.team.kids
      .map(({ body }) => `${body.x.toFixed(1)},${body.z.toFixed(1)}`)
      .join(' ');
  }

  dispose(): void {
    this.#kids.dispose();
    this.#own.dispose();
    for (const figure of this.#fellows.values()) figure.dispose();
    this.#tones.dispose();
  }

  readonly #floorAt = (x: number, z: number): number =>
    this.#sources.world.groundHeight(x, z, 0.1, FLOOR);

  #puff({ x, z }: Spot): void {
    this.#puffs.burst(x, this.#floorAt(x, z) + 0.5, z, PUFF.count, PUFF.size);
  }

  /** Friends in disguise are drawn here, and not where friends are drawn. */
  #dressFellows(dt: number, fellows: readonly HideFigure[], visitor: Visitor): void {
    for (const [seat, figure] of this.#fellows) {
      if (fellows.some((one) => one.seat === seat)) continue;
      this.#fellows.delete(seat);
      this.#object.remove(figure.object);
      figure.dispose();
    }
    for (const { seat, guise, feet, yaw } of fellows) {
      let figure = this.#fellows.get(seat);
      if (!figure) {
        if (guise === 0) continue;
        figure = new GuiseFigure(this.#tones, this.#floorAt);
        this.#fellows.set(seat, figure);
        this.#object.add(figure.object);
      }
      if (figure.guise !== guise) this.#puff(feet);
      figure.step(dt, guise, { x: feet.x, z: feet.z, yaw }, visitor);
    }
  }

  /** Whoever could be walked through would be no riddle: they are as solid as everybody else. */
  #standInTheWay(fellows: readonly HideFigure[]): void {
    const { deserted, team } = this.pastime;
    this.#solids.forEach((solid, index) => {
      const kid = team.kids[index];
      const fellow = fellows[index - KID_COUNT];
      const stands = kid ? !deserted && kid.mood !== 'running' : (fellow?.guise ?? 0) > 0;
      const spot = kid?.body ?? fellow?.feet;
      if (spot) [solid.x, solid.z] = [spot.x, spot.z];
      solid.minY = stands ? 0 : NOWHERE;
      solid.maxY = solid.minY + FOLK_CONFIG.height;
    });
  }
}
