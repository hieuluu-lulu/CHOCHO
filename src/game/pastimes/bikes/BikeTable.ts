import { BikeGame, playBikes, type BikeRequest, type BikeState } from '../../../../shared/bikeRace';
import { OwnTable, RoomTable, type GameTable } from '../group/GameTable';

export type BikeTable = GameTable<BikeState, BikeRequest>;

/** What the room knows of the race. */
export interface BikeRoom {
  readonly bikes: BikeState | null;
  askBikes(request: BikeRequest): void;
}

/** The number of a player who is not in a room. */
const ALONE = 0;

/** The race of a player who is alone with those of the village. */
export function createOwnBikes(random: () => number): BikeTable {
  const game = new BikeGame({ random, present: () => 1 });
  return new OwnTable(game, (request) => {
    playBikes(game, ALONE, request);
  });
}

export const createRoomBikes = (room: BikeRoom): BikeTable =>
  new RoomTable(
    () => room.bikes,
    (request) => {
      room.askBikes(request);
    },
  );
