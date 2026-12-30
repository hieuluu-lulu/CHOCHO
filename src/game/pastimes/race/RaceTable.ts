import { playRace, RaceGame, type RaceRequest, type RaceState } from '../../../../shared/boatRace';
import { OwnTable, RoomTable, type GameTable } from '../group/GameTable';

export type RaceTable = GameTable<RaceState, RaceRequest>;

/** What the room knows of the race. */
export interface RaceRoom {
  readonly race: RaceState | null;
  askRace(request: RaceRequest): void;
}

/** The number of a player who is not in a room. */
const ALONE = 0;

/** The race of a player who is alone with those of the village. */
export function createOwnRace(random: () => number): RaceTable {
  const game = new RaceGame({ random, present: () => 1 });
  return new OwnTable(game, (request) => {
    playRace(game, ALONE, request);
  });
}

export const createRoomRace = (room: RaceRoom): RaceTable =>
  new RoomTable(
    () => room.race,
    (request) => {
      room.askRace(request);
    },
  );
