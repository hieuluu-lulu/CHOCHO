import { Group, MathUtils, Vector3, type Camera, type Object3D } from 'three';
import { isWithin, PLAY_OVER, type VillageHour } from '../data/evening';
import { TUG_CONFIG } from '../data/tug';
import { createToneRamp } from '../game/entities/celShading';
import { DustPuffs } from '../game/entities/Effects/DustPuffs';
import type { PlayerController } from '../game/entities/Player/PlayerController';
import { DRUM, TugDrum } from '../game/entities/Tug/TugDrum';
import { TugRope } from '../game/entities/Tug/TugRope';
import { TugTeamView } from '../game/entities/Tug/TugTeamView';
import type { Fellow } from '../game/pastimes/group/Fellow';
import type { WaysHome } from '../game/pastimes/group/Homegoers';
import { passersOf } from '../game/pastimes/group/PassingBody';
import type { OnPastime } from '../game/pastimes/Pastime';
import { TugOfWar } from '../game/pastimes/tug/TugOfWar';
import type { TugPlace } from '../game/pastimes/tug/TugPlace';
import type { TugRoom } from '../game/pastimes/tug/TugTable';
import type { CollisionWorld } from '../game/physics/CollisionWorld';
import type { Hush } from '../game/systems/Hush';
import type { Passerby } from '../game/systems/Passerby';
import { createRandom } from '../utils/createRandom';
import { AT_ONCE, type Works } from '../utils/Works';
import { floorOf } from './floorOf';
import type { GameStage } from './GameStage';
import { MovingPosts } from './MovingPosts';

/** Fixes how well the children pull, for somebody who plays alone. */
const TUG_SEED = 83;
const SIGHT = 80;
/** How quickly the rope comes up from the ground, and falls down again. */
const RAISE = { up: 2.6, down: 7 } as const;
/** Dust from under so many feet, and from under a behind. */
const DUST = { heave: 2, fall: 8, size: 0.2 } as const;

export interface TugStageSources {
  readonly place: TugPlace;
  readonly world: CollisionWorld;
  readonly hush: Hush;
  readonly ways: WaysHome | null;
  readonly hour: () => VillageHour | null;
  readonly player: PlayerController;
  readonly name: () => string;
  readonly seat: () => number | null;
  readonly room: TugRoom | null;
  readonly fellows: () => readonly Fellow[];
  readonly emit: OnPastime;
  /** What does not have to be made in the same breath as the rest. */
  readonly works?: Works;
}

/** Kéo co in a scene: the game, the rope, the children on it, and the drum that gives the beat. */
export class TugStage implements GameStage {
  readonly object: Object3D = new Group();
  readonly pastime: TugOfWar;
  readonly #tones = createToneRamp();
  // Made before anybody looks, see `works`.
  #team!: TugTeamView;
  readonly #rope: TugRope;
  readonly #drum: TugDrum;
  readonly #dust: DustPuffs;
  readonly #posts: MovingPosts;
  /** The children and their drummer, for a bicycle that rings; nobody lets go of the rope. */
  readonly passersby: readonly Passerby[];
  readonly #middle: Vector3;
  readonly #floorAt: (x: number, z: number) => number;
  #raise = 0;
  #reach = 3;
  /** Since the drum was beaten last. */
  #beaten = 9;

  constructor(sources: TugStageSources) {
    const { place, world, hush, ways, hour } = sources;
    this.#floorAt = floorOf(world);
    const random = createRandom(TUG_SEED);
    this.pastime = new TugOfWar({
      ...{ place, world, random, room: sources.room, fellows: sources.fellows },
      ...{ seat: sources.seat, name: sources.name },
      open: () => !hush.asleep && !hush.storm && !isWithin(PLAY_OVER, hour()),
      ...{ hush, ways },
      emit: (event, id) => {
        if (event === 'thump') this.#stamp();
        sources.emit(event, id);
      },
    });
    const { team } = this.pastime;
    const { drum, middle, ground } = place;
    const { works = AT_ONCE } = sources;
    works.soon(() => {
      this.#team = new TugTeamView(team, this.#tones, this.#floorAt, this.pastime.homegoers);
      this.object.add(this.#team.object);
    });
    this.#rope = new TugRope(middle, this.#floorAt(middle.x, middle.z), this.#tones);
    this.#drum = new TugDrum(drum, this.#floorAt(drum.x, drum.z), this.#tones);
    this.#dust = new DustPuffs(random);
    this.#posts = new MovingPosts(world, ground, team.kids.length + 1);
    this.passersby = passersOf<string>([...team.kids, team.drummer], {
      ...{ seed: TUG_SEED, floorAt: this.#floorAt },
      gone: (index) => this.pastime.homegoers.isGone(index),
      ease: { holding: 'rooted', toppled: 'rooted' },
    });
    this.#middle = new Vector3(middle.x, 0, middle.z);
    const floor = this.#floorAt(drum.x, drum.z);
    world.addMover(
      {
        kind: 'cylinder',
        ...{ x: drum.x, z: drum.z, radius: DRUM.radius },
        ...{ minY: floor, maxY: floor + DRUM.height },
      },
      ground,
    );
    this.object.name = 'tug-stage';
    this.object.add(this.#rope.object, this.#drum.object, this.#dust.object);
  }

  setOutlineDistance(distance: number): void {
    this.#team.setOutlineDistance(distance);
  }

  step(dt: number): void {
    const { team, taut, homegoers } = this.pastime;
    this.#beaten += dt;
    this.#dust.step(dt);
    this.#team.step(dt);
    const goal = taut ? 1 : 0;
    this.#raise = MathUtils.damp(this.#raise, goal, taut ? RAISE.up : RAISE.down, dt);
    this.#measure();
    team.kids.forEach(({ body, mood }, index) => {
      this.#posts.put(index, body, !homegoers.isGone(index) && mood === 'idle');
      if (mood === 'toppled') this.#land(team.kids[index]?.since ?? 1, dt, body.x, body.z);
    });
    const { drummer, kids } = team;
    const drums = drummer.mood === 'idle' && !homegoers.isGone(kids.length);
    this.#posts.put(kids.length, drummer.body, drums);
  }

  update(): void {
    this.#dust.update();
  }

  cull(alpha: number, time: number, camera: Camera): void {
    const { pastime } = this;
    const { strain, taut, rope, homegoers } = pastime;
    this.#team.update(alpha, camera, (index) => homegoers.isGone(index), { strain, taut });
    const near = this.#middle.distanceTo(camera.position) < SIGHT;
    this.#rope.object.visible = near;
    this.#drum.object.visible = near;
    if (!near) return;
    this.#rope.update(rope, this.#raise, this.#reach, taut ? strain : 0, time);
    this.#drum.update(this.#beaten);
  }

  describe(info: Record<string, number | string | boolean>): void {
    const { board, state, rope, team, taut } = this.pastime;
    const me = board?.roster.find((one) => one.me);
    info['tug.phase'] = board?.phase ?? '';
    info['tug.left'] = board?.seconds ?? 0;
    info['tug.role'] = me?.role ?? '';
    info['tug.side'] = state?.players.find(({ who }) => who === me?.who)?.side ?? -1;
    info['tug.beat'] = state?.beat ?? 0;
    info['tug.rope'] = Math.round(rope * 100) / 100;
    info['tug.effort'] = board?.rope?.effort ?? -1;
    info['tug.taut'] = taut;
    info['tug.kids'] = team.kids.map(({ mood }) => mood).join(' ');
  }

  dispose(): void {
    this.#team.dispose();
    this.#tones.dispose();
  }

  /** How far from the middle the last hands are on the rope. */
  #measure(): void {
    const { state } = this.pastime;
    if (!state || state.phase === 'gather') return;
    const { first, apart, length } = TUG_CONFIG;
    const most = Math.max(
      ...[0, 1].map(
        (side) => state.players.filter((one) => one.side === side && one.role === 'pulls').length,
      ),
    );
    this.#reach = first + (most - 1) * Math.min(apart, length / Math.max(most, 1)) + 0.1;
  }

  /** `ta!`: the drum shakes, and dust flies from under everybody's heels. */
  #stamp(): void {
    this.#beaten = 0;
    for (const { body, mood } of this.pastime.team.kids) {
      if (mood !== 'holding') continue;
      const heel = body.facing;
      const [x, z] = [body.x - Math.sin(heel) * 0.25, body.z - Math.cos(heel) * 0.25];
      this.#dust.burst(x, this.#floorAt(x, z) + 0.04, z, DUST.heave, DUST.size);
    }
  }

  #land(since: number, dt: number, x: number, z: number): void {
    const at = 0.45;
    if (since >= at && since - dt < at)
      this.#dust.burst(x, this.#floorAt(x, z) + 0.06, z, DUST.fall, DUST.size * 1.3);
  }
}
