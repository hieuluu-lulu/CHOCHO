import { Group, type Camera, type Object3D } from 'three';
import { MATCH_RULES, MATCH_SIDES, type MatchSide } from '../../shared/footballMatch';
import { BALL_OVER, isWithin, type VillageHour } from '../data/evening';
import { createToneRamp } from '../game/entities/celShading';
import { FansView } from '../game/entities/Pastimes/FansView';
import { FootballView } from '../game/entities/Pastimes/FootballView';
import type { PlayerController } from '../game/entities/Player/PlayerController';
import type { Spot } from '../game/navigation/Spot';
import type { Bystander } from '../game/pastimes/football/Ball';
import { Football, type FootballPlacement } from '../game/pastimes/football/Football';
import { middleOf } from '../game/pastimes/football/FootballField';
import type { MatchFellow, MatchRoom } from '../game/pastimes/football/RoomMatch';
import { TouchlineFans } from '../game/pastimes/football/TouchlineFans';
import type { WaysHome } from '../game/pastimes/group/Homegoers';
import { passersOf } from '../game/pastimes/group/PassingBody';
import type { OnPastime } from '../game/pastimes/Pastime';
import type { Bounds, CollisionWorld } from '../game/physics/CollisionWorld';
import type { Hush } from '../game/systems/Hush';
import type { Passerby } from '../game/systems/Passerby';
import { createRandom } from '../utils/createRandom';
import { AT_ONCE, type Works } from '../utils/Works';
import { floorOf } from './floorOf';
import type { GameStage } from './GameStage';
import { MovingPosts } from './MovingPosts';

/** Fixes how the others on the football field play. */
const FOOTBALL_SEED = 10;
/** And how those who look on start aside for a bicycle. */
const FANS_SEED = 97;
/** So many others can be on the field at once; on it nobody runs through anybody. */
const MOST = MATCH_RULES.side * MATCH_SIDES.length - 1;
/** They are a little slimmer there than in the street: it is all about getting past. */
const SHOULDER = 0.2;

export interface FootballStageSources {
  readonly place: FootballPlacement;
  readonly world: CollisionWorld;
  /** Whom the ball leaves alone. */
  readonly animals: readonly Bystander[];
  readonly hush: Hush;
  readonly ways: WaysHome | null;
  readonly hour: () => VillageHour | null;
  readonly player: PlayerController;
  readonly name: () => string;
  readonly seat: () => number | null;
  readonly room: MatchRoom | null;
  readonly fellows: () => readonly MatchFellow[];
  readonly emit: OnPastime;
  /** What does not have to be made in the same breath as the rest. */
  readonly works?: Works;
}

/** Đá banh in a scene: the game, the ball, the nets, the children, and who wears which vest. */
export class FootballStage implements GameStage {
  readonly object: Object3D = new Group();
  readonly pastime: Football;
  readonly passersby: readonly Passerby[];
  // Made before anybody looks, see `works`.
  #view!: FootballView;
  readonly #sources: FootballStageSources;
  readonly #tones = createToneRamp();
  readonly #fans: TouchlineFans;
  #crowd!: FansView;
  /** The bodies of those who look on, and of the friends on the field. */
  readonly #posts: MovingPosts;
  readonly #rivals: MovingPosts;
  /** Whether somebody jumped for joy in the last step. */
  #joy = false;

  constructor(sources: FootballStageSources) {
    this.#sources = sources;
    const { place, world, animals, hush, ways, hour, room, seat, name, fellows } = sources;
    const floorAt = floorOf(world);
    this.pastime = new Football(
      place,
      animals,
      createRandom(FOOTBALL_SEED),
      sources.emit,
      {
        ...{ hush, ways },
        open: () => !hush.asleep && !hush.storm && !isWithin(BALL_OVER, hour()),
      },
      room ? { room, seat, name, fellows, floorAt } : null,
    );
    for (const solid of this.pastime.solids) world.addMover(solid, this.pastime.range);
    this.#fans = new TouchlineFans(place.fans ?? [], hush, ways);
    const { kids, homegoers } = this.#fans;
    const { range } = this.pastime;
    this.#rivals = new MovingPosts(world, range, MOST, () => SHOULDER);
    this.#posts = new MovingPosts(world, aroundOf(kids.map(({ home }) => home)), kids.length);
    this.passersby = [
      ...this.pastime.passersby(floorAt),
      ...passersOf(kids, {
        ...{ seed: FANS_SEED, floorAt },
        gone: (index) => homegoers.isGone(index),
        ease: {},
      }),
    ];
    this.object.name = 'football-stage';
    (sources.works ?? AT_ONCE).soon(() => {
      this.#view = new FootballView(this.pastime, place, floorAt);
      this.#crowd = new FansView(this.#fans, this.#tones, floorAt);
      this.object.add(this.#view.object, this.#crowd.object);
    });
  }

  /** Where one goes to play. */
  get meeting(): Spot {
    const { field } = this.pastime.pitch;
    return { x: field.x, z: middleOf(field) };
  }

  /**
   * Which vest somebody has on, by their place in the room; null for none. They pull it over as
   * soon as they are in a team, and give it back when they leave.
   */
  bibOf(seat: number | null): MatchSide | null {
    const one = this.pastime.room?.state?.players.find(({ who }) => who === seat);
    return one && one.role !== 'waits' ? one.side : null;
  }

  /** Who of the children is somewhere else just now, by their number; null for nobody. */
  set absent(index: number | null) {
    this.#view.absent = index;
  }

  setOutlineDistance(distance: number): void {
    this.#view.setOutlineDistance(distance);
    this.#crowd.setOutlineDistance(distance);
  }

  step(dt: number): void {
    this.#view.step(dt);
    const { pastime } = this;
    const { kids, homegoers } = this.#fans;
    const joy = pastime.kids.some(({ cheering }) => cheering > 0);
    if (joy && !this.#joy && !pastime.pitch.practice) this.#fans.rejoice();
    this.#joy = joy;
    this.#fans.step(dt, pastime.deserted, pastime.engaged ? pastime.shownBall.position : null);
    kids.forEach(({ body, mood }, index) => {
      this.#posts.put(index, body, !homegoers.isGone(index) && mood !== 'running');
    });
    this.#crowd.step(dt);
    this.#standInTheWay();
  }

  /** While the ball rolls nobody who plays can be run through, and there is no other time to. */
  #standInTheWay(): void {
    const state = this.pastime.room?.state ?? null;
    const { seat, fellows } = this.#sources;
    const own = seat();
    let index = 0;
    if (state?.phase === 'play' && this.pastime.active)
      for (const { who, role } of state.players) {
        if (role !== 'plays' || who === own || index >= MOST) continue;
        const fellow = fellows().find((one) => one.seat === who);
        if (fellow) this.#rivals.put(index++, fellow.feet, true);
      }
    for (; index < MOST; index += 1) this.#rivals.put(index, this.meeting, false);
  }

  update(): void {
    // Everything of it is posed in `cull`, once it is known what can be seen.
  }

  cull(alpha: number, _time: number, camera: Camera): void {
    this.#view.update(alpha, camera);
    this.#crowd.update(alpha, camera);
  }

  describe(info: Record<string, number | string | boolean>): void {
    const { pastime } = this;
    const { pitch, room, kids } = pastime;
    const state = room?.state ?? null;
    const round = (value: number): number => Math.round(value * 100) / 100;
    const { x, y, z } = pastime.shownBall.position;
    info['football.phase'] = state?.phase ?? '';
    info['football.score'] = state?.score.join('-') ?? '';
    info['football.runs'] = room?.runs ?? false;
    info['football.runner'] = state?.runs ?? -1;
    info['football.lag'] = round(room?.lag ?? 0);
    info['football.holder'] = pitch.holder ?? -1;
    info['football.ball'] = [x, y, z].map(round).join(' ');
    info['football.kids'] = kids.map((kid) => [kid.x, kid.z].map(round).join(' ')).join(', ');
    info['football.fans'] = this.#fans.kids.map(({ mood }) => mood).join(' ');
    info['football.teams'] =
      state?.players
        .map(({ who, role, side }) => `${String(who)}:${role}:${String(side)}`)
        .join(' ') ?? '';
  }

  dispose(): void {
    this.#view.dispose();
    this.#crowd.dispose();
    this.#tones.dispose();
  }
}

/** As much ground as the children take up who stand at these spots, also when they step aside. */
function aroundOf(spots: readonly Spot[]): Bounds {
  const [xs, zs] = [spots.map(({ x }) => x), spots.map(({ z }) => z)];
  if (spots.length === 0) return { minX: 0, maxX: 0, minZ: 0, maxZ: 0 };
  return {
    ...{ minX: Math.min(...xs) - 3, maxX: Math.max(...xs) + 3 },
    ...{ minZ: Math.min(...zs) - 3, maxZ: Math.max(...zs) + 3 },
  };
}
