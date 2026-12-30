import { MatchGame, playMatch, type MatchRequest } from '../../shared/footballMatch';
import { isVillager, playRaid, RaidGame, type RaidRequest } from '../../shared/gardenRaid';
import { HideGame, isKid, playHide, type HideRequest } from '../../shared/hideAndSeek';
import type { ServerMessage } from '../../shared/protocol';
import type { Report } from '../../shared/report';
import { ChoiGame, playChoi, type ChoiRequest } from '../../shared/baiChoi';
import { BikeGame, playBikes, type BikeRequest } from '../../shared/bikeRace';
import { playRace, RaceGame, type RaceRequest } from '../../shared/boatRace';
import { HeistGame, isHelper, playHeist, type HeistRequest } from '../../shared/sandalHeist';
import { playTug, TugGame, type TugRequest } from '../../shared/tugOfWar';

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
  /** Whether somebody plays right now, and is not in a menu. */
  readonly isHere: (seat: number) => boolean;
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

/** Of a match there is more that runs on: how long is left to play. */
const matchAsOfNow = (match: MatchGame) => {
  const now = asOfNow(match);
  return now && { ...now, clock: match.clock };
};

/** Of a yard full of dogs there is more: how much they want the fish by now. */
const heistAsOfNow = (heist: HeistGame) => {
  const now = asOfNow(heist);
  return now && { ...now, appetite: heist.appetite };
};

/**
 * The games of a room, of which the room is the referee: trốn tìm at the market, hái trộm rau
 * in the garden, kéo co before the communal house, đá banh and đua ghe by the river, đua xe đạp
 * round the village, bài chòi at the fair, and lấy lại dép at the house of ông Cửu. All of them can
 * go on at once.
 */
export class VillageGames {
  readonly #options: GamesOptions;
  readonly #hide: HideGame;
  readonly #raid: RaidGame;
  readonly #tug: TugGame;
  readonly #match: MatchGame;
  readonly #race: RaceGame;
  readonly #bikes: BikeGame;
  readonly #choi: ChoiGame;
  readonly #heist: HeistGame;
  readonly #tables: readonly Table[];

  constructor(options: GamesOptions) {
    this.#options = options;
    const { random, present, isHere } = options;
    const [hide, raid, tug] = [
      new HideGame({ random, present }),
      new RaidGame({ present }),
      new TugGame({ random, present }),
    ];
    const [match, race, bikes] = [
      new MatchGame({ present, isHere }),
      new RaceGame({ random, present }),
      new BikeGame({ random, present }),
    ];
    [this.#hide, this.#raid, this.#tug] = [hide, raid, tug];
    [this.#match, this.#race, this.#bikes] = [match, race, bikes];
    const choi = new ChoiGame({ random, present });
    this.#choi = choi;
    const heist = new HeistGame({ present });
    this.#heist = heist;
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
      {
        game: match,
        message: (now) => ({ type: 'matching', game: now ? matchAsOfNow(match) : match.state }),
        told: null,
      },
      {
        game: race,
        message: (now) => ({ type: 'racing', game: now ? asOfNow(race) : race.state }),
        told: null,
      },
      {
        game: bikes,
        message: (now) => ({ type: 'biking', game: now ? asOfNow(bikes) : bikes.state }),
        told: null,
      },
      {
        game: choi,
        message: (now) => ({ type: 'choi', game: now ? asOfNow(choi) : choi.state }),
        told: null,
      },
      {
        game: heist,
        message: (now) => ({ type: 'heist', game: now ? heistAsOfNow(heist) : heist.state }),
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

  match(seat: number, request: MatchRequest): void {
    playMatch(this.#match, seat, request);
    this.tell();
  }

  /** Whose window works out what the football does; null while it lies still. */
  get runner(): number | null {
    return this.#match.runs;
  }

  /** Whether somebody is in the match that goes on by the river. */
  isOnPitch(seat: number): boolean {
    return this.#match.plays(seat);
  }

  race(seat: number, request: RaceRequest): void {
    playRace(this.#race, seat, request);
    this.tell();
  }

  bikes(seat: number, request: BikeRequest): void {
    playBikes(this.#bikes, seat, request);
    this.tell();
  }

  choi(seat: number, request: ChoiRequest): void {
    playChoi(this.#choi, seat, request);
    this.tell();
  }

  /**
   * Something of lấy lại dép, for themselves or for one of the children who help them. Whether they
   * stand by the heap, or at the basket, is not looked at: the room knows no places, only how far
   * people are from each other, and here nobody plays against anybody. Whoever cheats has the same
   * basket as their friends, takes no more than two pairs at a time, and spoils nobody's fun but
   * their own.
   */
  heist(seat: number, request: HeistRequest): void {
    const { act, by } = request;
    if (act === 'call' || act === 'quit' || by === seat)
      playHeist(this.#heist, { ...request, by: seat });
    else if (isHelper(by) && this.#isAlone(this.#heist.state?.players, isHelper, seat))
      playHeist(this.#heist, request);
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
