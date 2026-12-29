import { Group, Vector3, type Camera, type Object3D } from 'three';
import type { Sitting } from '../../shared/boardGame';
import { isWithin, PLAY_OVER, type VillageHour } from '../data/evening';
import { FOLK_CONFIG } from '../data/folk';
import type { OutfitId } from '../data/outfits';
import type { TableSight } from '../game/camera/TableSight';
import { BoardView } from '../game/entities/Board/BoardView';
import { KeeperView } from '../game/entities/Board/KeeperView';
import { LaidHat } from '../game/entities/Board/LaidHat';
import { createToneRamp } from '../game/entities/celShading';
import type { Sowing } from '../game/entities/Figure/boardPoses';
import type { WaysHome } from '../game/pastimes/group/Homegoers';
import { stoolOf, type BoardPlace } from '../game/pastimes/mandarin/boardPlan';
import { Mandarin, type Fellow } from '../game/pastimes/mandarin/Mandarin';
import { SowingHand } from '../game/pastimes/mandarin/SowingHand';
import type { OnPastime } from '../game/pastimes/Pastime';
import { ViewCuller } from '../game/rendering/ViewCuller';
import type { Hush } from '../game/systems/Hush';
import { createRandom } from '../utils/createRandom';

/** Fixes how whoever keeps the board thinks. */
const BOARD_SEED = 61;
const CULL_RADIUS = 2.6;
/**
 * Whoever plays on a board is looked at from right above, so that one sees all of it past their
 * head, with the other one across from them.
 */
const FROM_ABOVE = { pitch: 1.33, lift: -0.82 } as const;

export interface BoardSources {
  readonly place: BoardPlace;
  readonly hush: Hush;
  /** How whoever keeps the board gets home; null where no way is laid out. */
  readonly ways: WaysHome | null;
  /** What they walk on. */
  readonly floorAt: (x: number, z: number) => number;
  readonly hour: () => VillageHour | null;
  /** The player, wherever they are. */
  readonly player: { readonly position: Vector3 };
  readonly fellows: () => readonly Fellow[];
  readonly seat: () => number | null;
  /** What the player wears: their hat lies beside the stool. */
  readonly outfit: () => OutfitId;
  readonly emit: OnPastime;
}

/**
 * Ô ăn quan in a scene: the board under the banyan with its stones, whoever keeps it, and what
 * the hands of those do who play.
 */
export class BoardStage {
  readonly pastime: Mandarin;
  readonly #sources: BoardSources;
  readonly #object = new Group();
  /** What is by the board, and drawn only if that is in the picture. */
  readonly #spot = new Group();
  readonly #tones = createToneRamp();
  readonly #view: BoardView;
  readonly #keeper: KeeperView;
  readonly #hat: LaidHat;
  readonly #mine = new SowingHand();
  readonly #theirs = new SowingHand();
  readonly #middle: Vector3;
  readonly #culler = new ViewCuller();
  #sight: TableSight | null = null;
  #time = 0;

  constructor(sources: BoardSources) {
    this.#sources = sources;
    const { place, hush, ways, hour, fellows, seat } = sources;
    this.pastime = new Mandarin({
      ...{ place, hush, ways, fellows, seat, random: createRandom(BOARD_SEED) },
      open: () => !hush.asleep && !hush.storm && !isWithin(PLAY_OVER, hour()),
      emit: (event, id) => {
        // Whoever keeps the board is glad of what the other one is sorry for, if they played.
        const played = this.pastime.keeper.side !== null;
        if (played && (event === 'won' || event === 'lost')) this.#keeper.react(event === 'lost');
        sources.emit(event, id);
      },
    });
    const { table, keeper } = this.pastime;
    this.#view = new BoardView(table.board, this.#tones);
    this.#keeper = new KeeperView(keeper, place, this.#tones, sources.floorAt);
    this.#hat = new LaidHat(this.#tones);
    this.#view.object.add(this.#hat.object);
    this.#middle = new Vector3(place.x, place.floor, place.z);
    this.#view.object.position.copy(this.#middle);
    this.#object.name = 'board-stage';
    this.#spot.add(this.#view.object, this.#keeper.object);
    this.#object.add(this.#spot, this.#keeper.walker);
  }

  get object(): Object3D {
    return this.#object;
  }

  /** What the others are told of the game; null while the player does not sit at it. */
  get sitting(): Sitting | null {
    return this.pastime.sitting;
  }

  /** What the player's hand does; null while they do not sit here. */
  get sowing(): Readonly<Sowing> | null {
    return this.pastime.active ? this.#mine.sowing : null;
  }

  /** Whether the player sits here, to play or to look on: bareheaded, their hat beside them. */
  get seated(): boolean {
    return this.pastime.active;
  }

  /** For the camera, while the player sits here; the same until they sit somewhere else. */
  get sight(): TableSight | null {
    const { side } = this.pastime;
    if (side === null) this.#sight = null;
    else {
      const { yaw } = stoolOf(side);
      if (this.#sight?.yaw !== yaw) this.#sight = { middle: this.#middle, yaw, ...FROM_ABOVE };
    }
    return this.#sight;
  }

  /** One simulation step, after that of the pastime. */
  step(dt: number): void {
    const { table, side, keeper } = this.pastime;
    this.#mine.step(dt, table, side);
    this.#theirs.step(dt, table, keeper.side);
    this.#keeper.step(dt);
  }

  /** Shows it all as it is at a point in simulation time in seconds. */
  update(time: number): void {
    const seconds = Math.max(time - this.#time, 0);
    this.#time = time;
    const { table, side, chosen, keeper } = this.pastime;
    this.#view.update(table, side ?? 0, chosen, seconds, time);
    this.#hat.update(this.seated ? stoolOf(side) : null, this.#sources.outfit());
    const { board, busy, moves } = table;
    const playing = keeper.side !== null && moves !== '' && !board.over;
    const thinks = playing && !busy && board.turn === keeper.side;
    const { position } = this.#sources.player;
    this.#keeper.update(this.#theirs.sowing, { thinks, playing }, position, seconds, time);
  }

  /** Leaves out what the camera cannot see. Call after it has been placed. */
  cull(alpha: number, camera: Camera): void {
    this.#culler.set(camera);
    const away = this.#middle.distanceTo(camera.position);
    this.#spot.visible = away < FOLK_CONFIG.draw && this.#culler.sees(this.#middle, CULL_RADIUS);
    this.#keeper.setDetail(away);
    this.#keeper.cull(alpha, camera);
  }

  describe(info: Record<string, number | string | boolean>): void {
    const { table, side, keeper, chosen, count, total } = this.pastime;
    info['board.side'] = side ?? -1;
    info['board.round'] = table.round;
    info['board.moves'] = table.moves;
    info['board.turn'] = table.board.turn;
    info['board.over'] = table.board.over;
    info['board.busy'] = table.busy;
    info['board.chosen'] = chosen ?? -1;
    info['board.score'] = `${String(count)}:${String(total)}`;
    info['board.keeper'] = keeper.here ? (keeper.side ?? -1) : -2;
  }

  dispose(): void {
    this.#view.dispose();
    this.#keeper.dispose();
    this.#hat.dispose();
    this.#tones.dispose();
  }
}
