import { MOST_ROUNDS, type Sitting } from '../../../../shared/boardGame';
import { BOARD_KEEPER, MANDARIN_CONFIG as CONFIG } from '../../../data/mandarin';
import type { PastimeAction } from '../../../data/pastimes';
import type { Point3 } from '../../physics/CollisionWorld';
import type { Hush } from '../../systems/Hush';
import { away, type OnPastime, type Pastime, type Performer, type Steering } from '../Pastime';
import { Seat } from '../Seat';
import { BoardKeeper } from './BoardKeeper';
import { stoolOf, type BoardPlace } from './boardPlan';
import { MandarinTable, type Doing } from './MandarinTable';
import { chooseMove } from './opponent';
import { isEmpty, isEnd, other, placeOf, ROW, scoreOf, type Side, type Step } from './rules';

/** Somebody else in the room; `sitting` while they sit at the board. */
export interface Fellow {
  /** Their place in the room. */
  readonly seat: number;
  readonly name: string;
  readonly sitting: Sitting | null;
}

export interface MandarinSources {
  readonly place: BoardPlace;
  readonly random: () => number;
  readonly hush: Pick<Hush, 'asleep' | 'sees'>;
  /** Everybody else in the room, and the player's own place in it; null in none. */
  readonly fellows: () => readonly Fellow[];
  readonly seat: () => number | null;
  readonly emit: OnPastime;
}

/** Somebody who has never played is told the rules move by move. */
const LESSONS = ['first', 'second', 'third'] as const;
/** What has just happened, for as long as it is told. */
type Note = 'took' | 'tookMandarin' | 'lost' | 'lostMandarin' | 'refill';
/** So much of a push to one side chooses another square. */
const PUSH = 0.5;

/**
 * Ô ăn quan: a board drawn with chalk under the banyan, and two stools. Whoever sits down plays
 * with the child who keeps it, or with a friend who sits there already, and goes on with whatever
 * game lies there. Left and right choose one of one's own squares; two buttons say which way round
 * its stones are dropped. It is played for the fun of it.
 */
export class Mandarin implements Pastime {
  readonly id = 'mandarin';
  readonly target = 'mandarin';
  readonly gauge = null;
  readonly table: MandarinTable;
  readonly keeper: BoardKeeper;
  readonly #sources: MandarinSources;
  readonly #seat = new Seat();
  readonly #steering = { moveX: 0, moveY: 0, cameraYaw: 0 };
  #side: Side = 0;
  #square = 2;
  /** Seconds until a direction that is held down counts again; null while none is. */
  #again: number | null = null;
  #note: Note | null = null;
  #noted = 0;
  /** How many moves the player has made since the game was opened. */
  #made = 0;
  /** Whether the end of the game that lies there has been told of. */
  #told = false;
  /** The friends who sit here, as of the last step. */
  #seated: readonly Fellow[] = [];
  /** For the others: written anew only if something of it changes. */
  #sitting: Sitting | null = null;

  constructor(sources: MandarinSources) {
    this.#sources = sources;
    this.table = new MandarinTable(this.#onDoing);
    this.keeper = new BoardKeeper(sources.place, sources.hush, sources.random);
  }

  get active(): boolean {
    return this.#seat.taken;
  }

  get carries(): 'playing' | null {
    return this.active ? 'playing' : null;
  }

  /** On which side the player sits; null while they do not. */
  get side(): Side | null {
    return this.active ? this.#side : null;
  }

  /** The square they would move from; null unless it is up to them. */
  get chosen(): number | null {
    return this.#isMyTurn ? placeOf(this.#side, this.#square) : null;
  }

  /** What the others are told; null while the player does not sit here. The same until it changes. */
  get sitting(): Sitting | null {
    const { round, moves } = this.table;
    if (!this.active) this.#sitting = null;
    else if (
      this.#sitting?.side !== this.#side ||
      this.#sitting.round !== round ||
      this.#sitting.moves !== moves
    )
      this.#sitting = { side: this.#side, round, moves };
    return this.#sitting;
  }

  get action(): PastimeAction | null {
    if (!this.active) return 'sitDown';
    if (this.#isMyTurn) return 'sowLeft';
    return this.#isOver && this.#hasRival ? 'playAgain' : null;
  }

  get other(): PastimeAction | null {
    return this.#isMyTurn ? 'sowRight' : null;
  }

  get subject(): string {
    return this.#rival?.name ?? BOARD_KEEPER;
  }

  get line(): string {
    if (this.#isOver) {
      if (!this.#hasRival) return 'sleepy';
      const lead = this.count - this.total;
      return lead > 0 ? 'won' : lead < 0 ? 'beaten' : 'even';
    }
    if (this.#note) return this.#note;
    if (!this.#rival && !this.#isWithKeeper) return 'alone';
    const { doing, board } = this.table;
    if (doing) return doing.side === this.#side ? 'sowing' : 'watching';
    if (board.turn !== this.#side) return 'theirs';
    return LESSONS[this.#made] ?? 'yours';
  }

  /** What the player has won, and what the other one has. */
  get count(): number {
    return scoreOf(this.table.shown, this.#side);
  }

  get total(): number {
    return scoreOf(this.table.shown, other(this.#side));
  }

  distanceFrom(player: Point3, riding: boolean): number {
    if (riding || this.#seated.length > 1) return Infinity;
    // At night there is nobody to play with, unless friends are about.
    if (!this.keeper.willing && this.#sources.fellows().length === 0) return Infinity;
    const distance = away(player, this.#sources.place);
    return distance <= CONFIG.reach ? distance : Infinity;
  }

  interact(player: Performer): void {
    if (!this.active) this.#sitDown(player);
    else if (this.#isMyTurn) this.#sow(-1);
    else if (this.#isOver && this.#hasRival) this.#playAgain();
  }

  interactOther(): void {
    if (this.#isMyTurn) this.#sow(1);
  }

  update(dt: number, player: Performer, steering: Steering): void {
    const seated = this.#sources.fellows().filter(({ sitting }) => sitting !== null);
    this.#seated = seated;
    if (this.active) this.#sit(dt, player, steering);
    // Whoever only looks on sees what those see who play.
    if (!this.active && seated[0]?.sitting) this.table.follow(seated[0].sitting);
    this.table.step(dt);
    this.#noted -= dt;
    if (this.#noted <= 0 && !this.table.busy) this.#note = null;
    this.#keep(dt);
    if (!this.active) return;
    this.#judge();
    // What there was in the square may have been sown, or won, by now.
    const mine = placeOf(this.#side, this.#square);
    if (this.#isMyTurn && isEmpty(this.table.board, mine)) this.#choose(1);
  }

  leave(): void {
    this.#seat.leave();
    this.#note = null;
  }

  reset(): void {
    this.leave();
    if (this.table.moves !== '') this.table.begin(0);
    this.#told = false;
  }

  get #isOver(): boolean {
    return this.table.board.over && !this.table.busy;
  }

  /** Nobody makes a move that there is nobody to answer. */
  get #isMyTurn(): boolean {
    const { board, busy } = this.table;
    if (!this.#seat.settled || busy || board.over || board.turn !== this.#side) return false;
    return this.#rival !== null || this.#isWithKeeper;
  }

  /** The friend on the other side; null for none. */
  get #rival(): Fellow | null {
    return this.#seated.find(({ sitting }) => sitting?.side === other(this.#side)) ?? null;
  }

  get #isWithKeeper(): boolean {
    return this.keeper.here && this.keeper.side === other(this.#side);
  }

  /** Whether there is somebody for another game. */
  get #hasRival(): boolean {
    return this.#rival !== null || (this.#isWithKeeper && this.keeper.willing);
  }

  #sitDown(player: Performer): void {
    const taken = this.#seated.map(({ sitting }) => sitting?.side);
    if (taken.length > 1) return;
    this.#takeSide(player, taken.includes(0) ? 1 : 0);
    // Whatever game lies there goes on; one that is over is cleared away.
    if (this.table.board.over && taken.length === 0) this.#playAgain();
    this.#told = this.table.board.over;
  }

  #takeSide(player: Performer, side: Side): void {
    const { x, z, floor } = this.#sources.place;
    const stool = stoolOf(side);
    this.#side = side;
    this.#again = null;
    this.#seat.take(player, {
      x: x + stool.x,
      z: z + stool.z,
      yaw: stool.yaw,
      floor,
      height: CONFIG.stool.height,
    });
  }

  #playAgain(): void {
    this.table.begin((this.table.round + 1) % (MOST_ROUNDS + 1));
    this.#told = false;
    this.#note = null;
  }

  #sow(way: 1 | -1): void {
    if (!this.table.make({ square: this.#square, way })) return;
    this.#made += 1;
    this.#note = null;
  }

  /** One step on the stool: only forth and back get up from it, left and right choose. */
  #sit(dt: number, player: Performer, { moveX, moveY, cameraYaw }: Steering): void {
    const steering = this.#steering;
    [steering.moveY, steering.cameraYaw] = [moveY, cameraYaw];
    if (!this.#seat.hold(dt, player, steering)) {
      this.#note = null;
      return;
    }
    this.#agree(player);
    if (!this.#isMyTurn) return;
    if (Math.abs(moveX) < PUSH) {
      this.#again = null;
      return;
    }
    const first = this.#again === null;
    this.#again = (this.#again ?? 0) - dt;
    if (this.#again > 0) return;
    this.#again += first ? CONFIG.repeat.first : CONFIG.repeat.next;
    this.#choose(moveX > 0 ? 1 : -1);
  }

  /** On to the next square with something in it, round and round. */
  #choose(way: 1 | -1): void {
    for (let on = 1; on < ROW; on += 1) {
      const square = (this.#square + way * on + ROW * ROW) % ROW;
      if (isEmpty(this.table.board, placeOf(this.#side, square))) continue;
      this.#square = square;
      return;
    }
  }

  /**
   * Comes to terms with the friends who sit here too. Of two who sat down on the same stool the
   * one with the lower place in the room keeps it; and whoever is ahead in the game is right, or
   * again the one with the lower place where both have made another move.
   */
  #agree(player: Performer): void {
    const mine = this.#sources.seat() ?? 0;
    const seated = this.#seated;
    const taken = (side: Side): boolean =>
      seated.some(({ seat, sitting }) => sitting?.side === side && seat < mine);
    if (taken(this.#side)) {
      if (taken(other(this.#side))) {
        this.#seat.getUp(player);
        return;
      }
      this.#takeSide(player, other(this.#side));
    }
    for (const { seat, sitting } of seated)
      if (sitting && this.#isAhead(sitting, seat < mine)) this.table.follow(sitting);
  }

  #isAhead({ round, moves }: Sitting, first: boolean): boolean {
    if (round !== this.table.round) return round > this.table.round;
    if (moves.startsWith(this.table.moves)) return moves.length > this.table.moves.length;
    return first && !this.table.moves.startsWith(moves);
  }

  /** The child who keeps the board sits wherever there is room, and plays if they are needed. */
  #keep(dt: number): void {
    const { keeper, table } = this;
    const taken = this.#seated.map(({ sitting }) => sitting?.side ?? null);
    if (this.active) taken.push(this.#side);
    const free = !taken.includes(1) ? 1 : !taken.includes(0) ? 0 : null;
    keeper.attend(free, taken.length === 1 && !table.board.over && !this.#isStale);
    // The window of whoever plays with them thinks for them.
    const theirs = this.active && this.#rival === null && this.#isWithKeeper;
    const { board } = table;
    if (!theirs || board.over || table.busy || board.turn !== keeper.side) {
      keeper.rest();
      return;
    }
    if (!keeper.ponder(dt)) return;
    const move = chooseMove(board, this.#sources.random, keeper.whim);
    if (move) table.make(move);
  }

  /** Nothing has been played yet: then nobody stays up for it. */
  get #isStale(): boolean {
    return this.table.moves === '';
  }

  /** Tells once how a game has ended. */
  #judge(): void {
    if (!this.table.board.over) this.#told = false;
    if (!this.#isOver || this.#told) return;
    this.#told = true;
    const lead = this.count - this.total;
    if (this.#rival === null && lead !== 0) this.keeper.learn(lead < 0);
    this.#sources.emit(lead >= 0 ? 'won' : 'lost', this.id);
  }

  readonly #onDoing = (doing: Doing, { from, mandarins }: Step, side: Side): void => {
    this.#sources.emit(DOING_EVENTS[doing], this.id);
    if (!this.active || this.table.board.over || doing === 'scoop' || doing === 'drop') return;
    const mine = side === this.#side;
    if (doing === 'refill') this.#note = mine ? 'refill' : this.#note;
    else if (isEnd(from) && mandarins > 0) this.#note = mine ? 'tookMandarin' : 'lostMandarin';
    else if (this.#note !== 'tookMandarin' && this.#note !== 'lostMandarin')
      this.#note = mine ? 'took' : 'lost';
    this.#noted = CONFIG.told;
  };
}

const DOING_EVENTS = {
  scoop: 'scoop',
  drop: 'stone',
  win: 'gather',
  refill: 'stone',
} as const satisfies Record<Doing, string>;
