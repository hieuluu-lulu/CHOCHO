import { Group, type Camera } from 'three';
import type { ExpressionId } from '../data/expressions';
import type { LessonId } from '../data/missions';
import type { OutfitId } from '../data/outfits';
import type { VillageHour } from '../data/evening';
import type { Folk } from '../game/entities/Folk/Folk';
import type { PlayerAnimator } from '../game/entities/Player/PlayerAnimator';
import type { PlayerController } from '../game/entities/Player/PlayerController';
import type { GameBoard, SungVerse } from '../game/GameplayHud';
import type { Spot } from '../game/navigation/Spot';
import type { Bystander } from '../game/pastimes/football/Ball';
import type { MatchFellow, MatchRoom } from '../game/pastimes/football/RoomMatch';
import type { HideRoom } from '../game/pastimes/hiding/HideTable';
import type { ChoiRoom } from '../game/pastimes/fair/ChoiTable';
import type { HeistRoom } from '../game/pastimes/heist/HeistTable';
import type { Pack } from '../game/pastimes/heist/SandalHeist';
import { Overheard } from '../game/pastimes/fair/Overheard';
import type { WaysHome } from '../game/pastimes/group/Homegoers';
import type { OnPastime, Pastime } from '../game/pastimes/Pastime';
import type { RaidRoom } from '../game/pastimes/raid/RaidTable';
import type { RaceRoom } from '../game/pastimes/race/RaceTable';
import type { TugRoom } from '../game/pastimes/tug/TugTable';
import type { Saddle, TimeKeeper } from '../game/pastimes/bikes/BikeRace';
import type { BikeRoom } from '../game/pastimes/bikes/BikeTable';
import type { FairNight } from '../game/systems/FairNight';
import type { Hush } from '../game/systems/Hush';
import type { Passerby } from '../game/systems/Passerby';
import type { Area } from '../game/world/Area';
import { AT_ONCE } from '../utils/Works';
import { BikeStage } from './BikeStage';
import { ChoiStage, type ChoiFellow } from './fair/ChoiStage';
import type { PosedFellow } from '../game/entities/Heist/PlayerHands';
import type { Hear } from './heist/HeistSounds';
import type { Say } from './heist/HeistTalk';
import { HeistStage } from './HeistStage';
import { FootballStage } from './FootballStage';
import type { GameStage } from './GameStage';
import { HideStage, type HideFigure } from './HideStage';
import { RaceStage } from './RaceStage';
import { RaidStage } from './RaidStage';
import { TugStage } from './TugStage';

/** What a room knows of the games that are played in it. */
export type GamesRoom = HideRoom &
  RaidRoom &
  TugRoom &
  MatchRoom &
  RaceRoom &
  BikeRoom &
  ChoiRoom &
  HeistRoom;
/** And whoever else may be in one. */
export type GamesFellow = HideFigure & MatchFellow & ChoiFellow & PosedFellow;

export interface GamesSources {
  readonly area: Area;
  readonly folk: readonly Folk[];
  readonly hush: Hush;
  readonly ways: WaysHome | null;
  readonly hour: () => VillageHour | null;
  /** Whether there is a fair, and how far it has got. */
  readonly night: FairNight;
  readonly player: PlayerController;
  readonly animator: PlayerAnimator;
  readonly name: () => string;
  readonly seat: () => number | null;
  readonly room: GamesRoom | null;
  readonly fellows: () => readonly GamesFellow[];
  /** What the player has on. */
  readonly outfit: () => OutfitId;
  /** Whom a ball leaves alone. */
  readonly animals: readonly Bystander[];
  readonly emit: OnPastime;
  /** Somebody who hides toots, over there; and bà Tám has seen somebody, from there. */
  readonly onToot: (spot: Spot) => void;
  readonly onAlarm: (spot: Spot) => void;
  /** For a race on bicycles: the player's own, the best times, and what the road is like. */
  readonly saddle: Saddle;
  readonly times: TimeKeeper;
  readonly wet: () => number;
  readonly dusk: () => number;
  /** Whether somebody of the village is talking to the player: nobody sets off to race then. */
  readonly talking: () => boolean;
  /** Chú Bảy rings, over there; and somebody races past those who stand by the road. */
  readonly onBell: (spot: Spot) => void;
  readonly onRacedBy: (spot: Spot) => void;
  /** The dogs of ông Cửu, as far as they mind whoever is after the sandals. */
  readonly pack: Pack | null;
  /** Somebody of a game calls something out to the player. */
  readonly say: Say;
  /** Something of it is heard, over there. */
  readonly hear: Hear;
}

/**
 * The games that people of the village play together: trốn tìm at the market, hái trộm rau in the
 * garden, kéo co before the communal house, đá banh and đua ghe by the river, đua xe đạp from the
 * dike road round the village, bài chòi at the fair, and lấy lại dép at the house of ông Cửu. One is
 * in one of them at a time.
 */
export class GamesStage {
  readonly object = new Group();
  readonly hide: HideStage | null;
  readonly raid: RaidStage | null;
  readonly tug: TugStage | null;
  readonly football: FootballStage | null;
  readonly race: RaceStage | null;
  readonly bikes: BikeStage | null;
  readonly choi: ChoiStage | null;
  readonly heist: HeistStage | null;
  readonly pastimes: readonly Pastime[];
  readonly #all: readonly GameStage[];
  readonly #overheard: Overheard | null;
  readonly #player: PlayerController;
  readonly #places: Readonly<
    Record<'hiding' | 'raid' | 'tug' | 'race' | 'bikes' | 'choi' | 'heist', readonly Spot[]>
  >;

  constructor({ area, onToot, onAlarm, folk, animator, hour, animals, ...rest }: GamesSources) {
    const { hiding, raid, tug, football, race, bikes, fair, heist } = area.pastimes;
    const { world, works = AT_ONCE } = area;
    const shared = { ...rest, works };
    this.hide = hiding ? new HideStage({ ...shared, place: hiding, world, folk, onToot }) : null;
    this.raid = raid
      ? new RaidStage({ ...shared, place: raid, world, hour, animator, onAlarm })
      : null;
    this.tug = tug ? new TugStage({ ...shared, place: tug, world, hour }) : null;
    this.football = football
      ? new FootballStage({ ...shared, place: football, world, hour, animals })
      : null;
    this.race = race ? new RaceStage({ ...shared, place: race, world, hour }) : null;
    this.bikes = bikes ? new BikeStage({ ...shared, place: bikes, world, animator }) : null;
    this.choi = fair ? new ChoiStage({ ...shared, place: fair, world }) : null;
    this.heist = heist ? new HeistStage({ ...shared, place: heist, world, hour, animator }) : null;
    this.#overheard = fair && new Overheard(fair.hieu);
    this.#player = shared.player;
    const { hide, choi } = this;
    const all = [
      ...[hide, this.raid, this.tug, this.football],
      ...[this.race, this.bikes, choi, this.heist],
    ];
    this.#all = all.filter((stage) => stage !== null);
    this.pastimes = this.#all.map(({ pastime }) => pastime);
    const meeting = (place: { readonly meeting: Spot } | null): Spot[] =>
      place ? [place.meeting] : [];
    this.#places = {
      ...{ hiding: meeting(hiding), raid: meeting(raid), tug: meeting(tug) },
      ...{ race: meeting(race), bikes: meeting(bikes) },
      choi: fair ? fair.huts.map(({ foot }) => foot) : [],
      heist: meeting(heist),
    };
    this.object.name = 'games';
    for (const { object } of this.#all) this.object.add(object);
  }

  /** Everybody who waits for a game, or is in one, for a bicycle that rings. */
  get passersby(): readonly Passerby[] {
    return this.#all.flatMap(({ passersby = [] }) => passersby);
  }

  /** The game that the player is in, for the HUD; null in none. */
  get board(): GameBoard | null {
    for (const { pastime } of this.#all) if (pastime.board) return pastime.board;
    return null;
  }

  /** What anh Hiệu sings, while the player stands by and is in no game; null out of earshot. */
  get verse(): SungVerse | null {
    const calling = this.board ? null : (this.choi?.calling ?? null);
    return this.#overheard?.listen(calling, this.#player.position) ?? null;
  }

  /** How fast the player walks who does not want to be noticed; null at their own pace. */
  get stroll(): number | null {
    const { hide, raid, heist } = this;
    return hide?.pastime.stroll ?? raid?.pastime.stroll ?? heist?.pastime.stroll ?? null;
  }

  /** And how fast they run who has something to carry. */
  get haste(): number | null {
    return this.raid?.pastime.haste ?? this.heist?.pastime.haste ?? null;
  }

  get creeps(): boolean {
    return this.raid?.pastime.creeps === true || this.heist?.pastime.creeps === true;
  }

  /** Whether the player has their arms full. */
  get laden(): boolean {
    return (this.raid?.pastime.load ?? 0) > 0 || (this.heist?.pastime.load ?? 0) > 0;
  }

  /** How far whatever goes is that the player does with their whole body; null without that. */
  get gesture(): number | null {
    if (this.raid?.pastime.carries === 'dozing') return 0;
    return this.tug && this.tug.pastime.carries !== null ? this.tug.pastime.gesture : null;
  }

  /** Which way the camera looks by itself while the player is taken along; null for no way. */
  get outlook(): number | null {
    const { hide, tug, football, race, bikes, choi } = this;
    for (const stage of [hide, tug, football, race, bikes, choi]) {
      const outlook = stage?.pastime.outlook ?? null;
      if (outlook !== null) return outlook;
    }
    return null;
  }

  /** What a game puts into the player's face; null while none does. */
  get mood(): ExpressionId | null {
    if (this.heist?.pastime.hunted === true) return 'scared';
    return this.bikes?.mood ?? this.choi?.mood ?? null;
  }

  /** As whom the player goes now; 0 for themselves. */
  get guise(): number {
    return this.hide?.guise ?? 0;
  }

  /** Where one goes to learn what a game teaches; null for whatever is no game. */
  spotsFor(lesson: LessonId): readonly Spot[] | null {
    const { hiding, raid, tug, race, bikes, choi, heist } = this.#places;
    if (lesson === 'hide-and-seek') return this.hide?.pastime.deserted === false ? hiding : [];
    if (lesson === 'raid-garden') return this.raid?.pastime.deserted === false ? raid : [];
    if (lesson === 'tug-of-war') return this.tug?.pastime.deserted === false ? tug : [];
    if (lesson === 'play-football')
      return this.football?.pastime.deserted === false ? [this.football.meeting] : [];
    if (lesson === 'boat-race') return this.race?.pastime.deserted === false ? race : [];
    if (lesson === 'race-bikes') return this.bikes?.pastime.deserted === false ? bikes : [];
    if (lesson === 'sandal-heist') return this.heist?.pastime.deserted === false ? heist : [];
    if (lesson === 'play-choi') return this.choi?.pastime.deserted === false ? choi : [];
    return null;
  }

  step(dt: number): void {
    for (const stage of this.#all) stage.step(dt);
  }

  update(alpha: number, time: number): void {
    for (const stage of this.#all) stage.update(alpha, time);
  }

  cull(alpha: number, time: number, camera: Camera): void {
    for (const stage of this.#all) stage.cull(alpha, time, camera);
  }

  setOutlineDistance(distance: number): void {
    for (const stage of this.#all) stage.setOutlineDistance(distance);
  }

  describe(info: Record<string, number | string | boolean>): void {
    for (const stage of this.#all) stage.describe(info);
  }

  dispose(): void {
    for (const stage of this.#all) stage.dispose();
  }
}
