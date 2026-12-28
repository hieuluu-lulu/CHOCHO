import { playTug, TugGame, type TugRequest, type TugState } from '../../../../shared/tugOfWar';
import { OwnTable, RoomTable, type GameTable } from '../group/GameTable';

export type TugTable = GameTable<TugState, TugRequest>;

/** What the room knows of the game. */
export interface TugRoom {
  readonly tug: TugState | null;
  askTug(request: TugRequest): void;
}

/** The number of a player who is not in a room. */
const ALONE = 0;

/** The game of a player who is alone with the children of the village. */
export function createOwnTug(random: () => number): TugTable {
  const game = new TugGame({ random, present: () => 1 });
  return new OwnTable(game, (request) => {
    playTug(game, ALONE, request);
  });
}

export const createRoomTug = (room: TugRoom): TugTable =>
  new RoomTable(
    () => room.tug,
    (request) => {
      room.askTug(request);
    },
  );
