import { ChoiGame, playChoi, type ChoiRequest, type ChoiState } from '../../../../shared/baiChoi';
import { OwnTable, RoomTable, type GameTable } from '../group/GameTable';

export type ChoiTable = GameTable<ChoiState, ChoiRequest>;

/** What the room knows of the game. */
export interface ChoiRoom {
  readonly choi: ChoiState | null;
  askChoi(request: ChoiRequest): void;
}

/** The number of a player who is not in a room. */
const ALONE = 0;

/** The game of a player who is alone with the people of the village. */
export function createOwnChoi(random: () => number): ChoiTable {
  const game = new ChoiGame({ random, present: () => 1 });
  return new OwnTable(game, (request) => {
    playChoi(game, ALONE, request);
  });
}

export const createRoomChoi = (room: ChoiRoom): ChoiTable =>
  new RoomTable(
    () => room.choi,
    (request) => {
      room.askChoi(request);
    },
  );
