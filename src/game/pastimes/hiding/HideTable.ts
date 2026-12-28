import {
  HideGame,
  playHide,
  type HideRequest,
  type HideState,
} from '../../../../shared/hideAndSeek';
import { OwnTable, RoomTable, type GameTable } from '../group/GameTable';

export type HideTable = GameTable<HideState, HideRequest>;

/** What the room knows of the game. */
export interface HideRoom {
  readonly hide: HideState | null;
  askHide(request: HideRequest): void;
}

/** The game of a player who is alone with the children of the village. */
export function createOwnHide(random: () => number): HideTable {
  const game = new HideGame({ random, present: () => 1 });
  return new OwnTable(game, (request) => {
    playHide(game, request);
  });
}

export const createRoomHide = (room: HideRoom): HideTable =>
  new RoomTable(
    () => room.hide,
    (request) => {
      room.askHide(request);
    },
  );
