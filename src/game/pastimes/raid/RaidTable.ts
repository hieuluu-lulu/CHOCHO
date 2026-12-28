import {
  playRaid,
  RaidGame,
  type RaidRequest,
  type RaidState,
} from '../../../../shared/gardenRaid';
import { OwnTable, RoomTable, type GameTable } from '../group/GameTable';

export type RaidTable = GameTable<RaidState, RaidRequest>;

/** What the room knows of the game. */
export interface RaidRoom {
  readonly raid: RaidState | null;
  askRaid(request: RaidRequest): void;
}

/** The game of a player who is alone with the children and bà Tám. */
export function createOwnRaid(): RaidTable {
  const game = new RaidGame({ present: () => 1 });
  return new OwnTable(game, (request) => {
    playRaid(game, request);
  });
}

export const createRoomRaid = (room: RaidRoom): RaidTable =>
  new RoomTable(
    () => room.raid,
    (request) => {
      room.askRaid(request);
    },
  );
