import type { GameBoard } from '../../GameplayHud';

type Row = GameBoard['roster'][number];

export interface BoardSource {
  readonly game: GameBoard['game'];
  readonly phase: GameBoard['phase'];
  readonly players: readonly Pick<Row, 'who' | 'role' | 'points' | 'side'>[];
  /** Seconds until the phase is over. */
  readonly left: number;
  readonly self: number;
  readonly blind: number | null;
  readonly rope?: GameBoard['rope'];
  /** Of football; then everybody's side is shown as well. */
  readonly score?: GameBoard['score'];
  readonly race?: GameBoard['race'];
  readonly bikes?: GameBoard['bikes'];
  readonly nameOf: (who: number) => string;
}

/** What the HUD shows of a game: the time that is left, and how it stands with everybody. */
function draw(source: BoardSource): GameBoard {
  const { game, phase, players, left, self, blind, nameOf } = source;
  const { rope = null, score = null, race = null, bikes = null } = source;
  return {
    ...{ game, phase, blind, rope, score, race, bikes },
    seconds: Math.max(Math.ceil(left), 0),
    roster: players.map(({ who, role, points, side }) => ({
      ...{ who, role, points, name: nameOf(who), me: who === self },
      ...(score && side !== undefined ? { side } : {}),
    })),
  };
}

/** Whether two views of the same kind say the same, one field after the other. */
const isAlike = <View extends object>(one: View | null, other: View | null): boolean =>
  one === other ||
  (one !== null &&
    other !== null &&
    (Object.keys(one) as (keyof View)[]).every((key) => one[key] === other[key]));

const isSameScore = (one: GameBoard['score'], other: GameBoard['score']): boolean =>
  one && other
    ? one.mine === other.mine && one.goals.every((goals, side) => goals === other.goals[side])
    : one === other;

function isSame(one: GameBoard, other: GameBoard): boolean {
  return (
    one.game === other.game &&
    one.phase === other.phase &&
    one.seconds === other.seconds &&
    one.blind === other.blind &&
    isAlike(one.rope, other.rope) &&
    isAlike(one.race, other.race) &&
    isAlike(one.bikes, other.bikes) &&
    isSameScore(one.score, other.score) &&
    one.roster.length === other.roster.length &&
    one.roster.every(({ who, role, points, name, side }, index) => {
      const same = other.roster[index];
      return (
        same?.who === who &&
        same.role === role &&
        same.points === points &&
        same.name === name &&
        same.side === side
      );
    })
  );
}

/** Keeps the board of a game: the same object until something of it changes. */
export class BoardKeeper {
  #board: GameBoard | null = null;

  show(source: BoardSource | null): GameBoard | null {
    const board = source && draw(source);
    if (!board || !this.#board || !isSame(board, this.#board)) this.#board = board;
    return this.#board;
  }
}
