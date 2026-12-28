import { isVillager, playRaid, RaidGame, type RaidRequest } from '../shared/gardenRaid.ts';
import { HideGame, isKid, playHide, type HideRequest } from '../shared/hideAndSeek.ts';
import type { ServerMessage } from '../shared/protocol.ts';
import type { Report } from '../shared/report.ts';
import { playTug, TugGame, type TugRequest } from '../shared/tugOfWar.ts';

/**
 * Whoever says that they have found somebody is no farther away from them than this, in meters: as
 * far as somebody is recognised, and a little more for whatever has happened since the last report.
 * And whoever says that they have got hold of somebody is this close to them.
 */
const FOUND_WITHIN = 10;
const CAUGHT_WITHIN = 6;

export interface GamesOptions {
  readonly random: () => number;
  /** How many people play right now. */
  readonly present: () => number;
  /** What somebody has told of themselves last, by their place. */
  readonly reportOf: (seat: number) => Report | null;
  /** Tells everybody in the room. */
  readonly tell: (message: ServerMessage) => void;
}

/** Any of the games, as far as somebody has to see to it that its time passes. */
interface Refereed {
  readonly state: object | null;
  readonly left: number;
  quit(who: number): void;
  update(dt: number): void;
}

/** A game, the last that everybody was told of it, and the message that says how it stands. */
interface Table {
  readonly game: Refereed;
  readonly message: (withTime: boolean) => ServerMessage;
  told: object | null;
}

/** How a game stands with the time that is left of it now, for whoever comes into the middle. */
const asOfNow = <T extends object>(game: { readonly state: T | null; readonly left: number }) =>
  game.state && { ...game.state, left: game.left };

/**
 * The games of a room, of which the server is the referee: trốn tìm at the market, hái trộm rau
 * in the garden, and kéo co before the communal house. All of them can go on at once.
 */
export class VillageGames {
  readonly #options: GamesOptions;
  readonly #hide: HideGame;
  readonly #raid: RaidGame;
  readonly #tug: TugGame;
  readonly #tables: readonly Table[];

  constructor(options: GamesOptions) {
    this.#options = options;
    const { random, present } = options;
    const [hide, raid, tug] = [
      new HideGame({ random, present }),
      new RaidGame({ present }),
      new TugGame({ random, present }),
    ];
    [this.#hide, this.#raid, this.#tug] = [hide, raid, tug];
    this.#tables = [
      {
        game: hide,
        message: (now) => ({ type: 'hiding', game: now ? asOfNow(hide) : hide.state }),
        told: null,
      },
      {
        game: raid,
        message: (now) => ({ type: 'raiding', game: now ? asOfNow(raid) : raid.state }),
        told: null,
      },
      {
        game: tug,
        message: (now) => ({ type: 'tugging', game: now ? asOfNow(tug) : tug.state }),
        told: null,
      },
    ];
  }

  /** Something of trốn tìm, for themselves or for the child that looks for them. */
  hide(seat: number, { act, by, whom }: HideRequest): void {
    if (act !== 'find' || by === seat) {
      // Where the children are their own window knows best.
      const apart = act === 'find' && whom !== null && !isKid(whom);
      if (!apart || this.#isNear(seat, whom, FOUND_WITHIN))
        playHide(this.#hide, { act, by: seat, whom });
    } else if (isKid(by) && this.#isAlone(this.#hide.state?.players, isKid, seat))
      playHide(this.#hide, { act, by, whom });
    this.tell();
  }

  /** Something of hái trộm rau, for themselves or for one of the village. */
  raid(seat: number, { act, by, what }: RaidRequest): void {
    if (act === 'call' || act === 'quit' || by === seat) {
      const apart = act === 'catch' && !isVillager(what);
      if (!apart || this.#isNear(seat, what, CAUGHT_WITHIN))
        playRaid(this.#raid, { act, by: seat, what });
    } else if (isVillager(by) && this.#isAlone(this.#raid.state?.players, isVillager, seat))
      playRaid(this.#raid, { act, by, what });
    this.tell();
  }

  tug(seat: number, request: TugRequest): void {
    playTug(this.#tug, seat, request);
    this.tell();
  }

  /** Somebody plays no longer, whatever it was. */
  quit(seat: number): void {
    for (const { game } of this.#tables) game.quit(seat);
    this.tell();
  }

  update(dt: number): void {
    for (const { game } of this.#tables) if (game.state) game.update(dt);
    this.tell();
  }

  /** Says how the games stand of which anything has changed. */
  tell(): void {
    for (const table of this.#tables) {
      const { state } = table.game;
      if (state === table.told) continue;
      table.told = state;
      this.#options.tell(table.message(false));
    }
  }

  /** What somebody has to know who has just come. */
  get news(): readonly ServerMessage[] {
    return this.#tables.filter(({ game }) => game.state).map(({ message }) => message(true));
  }

  /** Whether two people stand no farther from each other than this. */
  #isNear(seat: number, other: number, reach: number): boolean {
    const { reportOf } = this.#options;
    const [one, two] = [reportOf(seat)?.motion, reportOf(other)?.motion];
    return !!one && !!two && Math.hypot(one.x - two.x, one.z - two.z) <= reach;
  }

  /** Where only one of them plays, their window thinks for those of the village. */
  #isAlone(
    players: readonly { readonly who: number; readonly role: string }[] = [],
    isOfVillage: (who: number) => boolean,
    seat: number,
  ): boolean {
    const people = players.filter(({ who, role }) => !isOfVillage(who) && role !== 'waits');
    return people.length === 1 && people[0]?.who === seat;
  }
}
