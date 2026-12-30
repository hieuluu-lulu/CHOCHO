import {
  HeistGame,
  playHeist,
  type HeistRequest,
  type HeistState,
} from '../../../../shared/sandalHeist';
import { OwnTable, RoomTable, type GameTable } from '../group/GameTable';

export type HeistTable = GameTable<HeistState, HeistRequest>;

/** What the room knows of the game. */
export interface HeistRoom {
  readonly heist: HeistState | null;
  askHeist(request: HeistRequest): void;
}

/** The game of a player who is alone with the children. */
export function createOwnHeist(): HeistTable {
  const game = new HeistGame({ present: () => 1 });
  return new OwnTable(game, (request) => {
    playHeist(game, request);
  });
}

export const createRoomHeist = (room: HeistRoom): HeistTable =>
  new RoomTable(
    () => room.heist,
    (request) => {
      room.askHeist(request);
    },
  );
