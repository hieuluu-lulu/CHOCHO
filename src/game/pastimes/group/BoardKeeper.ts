import type { GameBoard } from '../../GameplayHud';

type Row = GameBoard['roster'][number];

export interface BoardSource {
  readonly game: GameBoard['game'];
  readonly phase: GameBoard['phase'];
  readonly players: readonly Pick<Row, 'who' | 'role' | 'points'>[];
  /** Seconds until the phase is over. */
  readonly left: number;
  readonly self: number;
  readonly blind: number | null;
  readonly rope?: GameBoard['rope'];
  readonly nameOf: (who: number) => string;
}

/** What the HUD shows of a game: the time that is left, and how it stands with everybody. */
function draw(source: BoardSource): GameBoard {
  const { game, phase, players, left, self, blind, rope = null, nameOf } = source;
  return {
    ...{ game, phase, blind, rope },
    seconds: Math.max(Math.ceil(left), 0),
    roster: players.map(({ who, role, points }) => ({
      ...{ who, role, points, name: nameOf(who), me: who === self },
    })),
  };
}

const isSameRope = (one: GameBoard['rope'], other: GameBoard['rope']): boolean =>
  one === other ||
  (one !== null &&
    other !== null &&
    (Object.keys(one) as (keyof typeof one)[]).every((key) => one[key] === other[key]));

function isSame(one: GameBoard, other: GameBoard): boolean {
  return (
    one.game === other.game &&
    one.phase === other.phase &&
    one.seconds === other.seconds &&
    one.blind === other.blind &&
    isSameRope(one.rope, other.rope) &&
    one.roster.length === other.roster.length &&
    one.roster.every(({ who, role, points, name }, index) => {
      const same = other.roster[index];
      return (
        same?.who === who && same.role === role && same.points === points && same.name === name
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
