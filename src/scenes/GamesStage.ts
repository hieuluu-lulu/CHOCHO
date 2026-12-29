import { Group, type Camera } from 'three';
import type { LessonId } from '../data/missions';
import type { VillageHour } from '../data/evening';
import type { Folk } from '../game/entities/Folk/Folk';
import type { PlayerAnimator } from '../game/entities/Player/PlayerAnimator';
import type { PlayerController } from '../game/entities/Player/PlayerController';
import type { GameBoard } from '../game/GameplayHud';
import type { Spot } from '../game/navigation/Spot';
import type { HideRoom } from '../game/pastimes/hiding/HideTable';
import type { WaysHome } from '../game/pastimes/group/Homegoers';
import type { OnPastime, Pastime } from '../game/pastimes/Pastime';
import type { RaidRoom } from '../game/pastimes/raid/RaidTable';
import type { TugRoom } from '../game/pastimes/tug/TugTable';
import type { Hush } from '../game/systems/Hush';
import type { Passerby } from '../game/systems/Passerby';
import type { Area } from '../game/world/Area';
import type { GameStage } from './GameStage';
import { HideStage, type HideFigure } from './HideStage';
import { RaidStage } from './RaidStage';
import { TugStage } from './TugStage';

/** What a room knows of the games that are played in it. */
export type GamesRoom = HideRoom & RaidRoom & TugRoom;

export interface GamesSources {
  readonly area: Area;
  readonly folk: readonly Folk[];
  readonly hush: Hush;
  readonly ways: WaysHome | null;
  readonly hour: () => VillageHour | null;
  readonly player: PlayerController;
  readonly animator: PlayerAnimator;
  readonly name: () => string;
  readonly seat: () => number | null;
  readonly room: GamesRoom | null;
  readonly fellows: () => readonly HideFigure[];
  readonly emit: OnPastime;
  /** Somebody who hides toots, over there; and bà Tám has seen somebody, from there. */
  readonly onToot: (spot: Spot) => void;
  readonly onAlarm: (spot: Spot) => void;
}

/**
 * The games that people of the village play together: trốn tìm at the market, hái trộm rau in the
 * garden, and kéo co before the communal house. One is in one of them at a time.
 */
export class GamesStage {
  readonly object = new Group();
  readonly hide: HideStage | null;
  readonly raid: RaidStage | null;
  readonly tug: TugStage | null;
  readonly pastimes: readonly Pastime[];
  readonly #all: readonly GameStage[];
  readonly #places: Readonly<Record<'hiding' | 'raid' | 'tug', readonly Spot[]>>;

  constructor({ area, onToot, onAlarm, folk, animator, hour, ...shared }: GamesSources) {
    const { hiding, raid, tug } = area.pastimes;
    const { world } = area;
    this.hide = hiding ? new HideStage({ ...shared, place: hiding, world, folk, onToot }) : null;
    this.raid = raid
      ? new RaidStage({ ...shared, place: raid, world, hour, animator, onAlarm })
      : null;
    this.tug = tug ? new TugStage({ ...shared, place: tug, world, hour }) : null;
    this.#all = [this.hide, this.raid, this.tug].filter((stage) => stage !== null);
    this.pastimes = this.#all.map(({ pastime }) => pastime);
    const meeting = (place: { readonly meeting: Spot } | null): Spot[] =>
      place ? [place.meeting] : [];
    this.#places = { hiding: meeting(hiding), raid: meeting(raid), tug: meeting(tug) };
    this.object.name = 'games';
    for (const { object } of this.#all) this.object.add(object);
  }

  /** Everybody who waits for a game, or is in one, for a bicycle that rings. */
  get passersby(): readonly Passerby[] {
    return [this.hide, this.raid, this.tug].flatMap((stage) => stage?.passersby ?? []);
  }

  /** The game that the player is in, for the HUD; null in none. */
  get board(): GameBoard | null {
    for (const { pastime } of this.#all) if (pastime.board) return pastime.board;
    return null;
  }

  /** How fast the player walks who does not want to be noticed; null at their own pace. */
  get stroll(): number | null {
    return this.hide?.pastime.stroll ?? this.raid?.pastime.stroll ?? null;
  }

  /** And how fast they run who has something to carry. */
  get haste(): number | null {
    return this.raid?.pastime.haste ?? null;
  }

  get creeps(): boolean {
    return this.raid?.pastime.creeps ?? false;
  }

  /** Whether the player has their arms full. */
  get laden(): boolean {
    return (this.raid?.pastime.load ?? 0) > 0;
  }

  /** How far whatever goes is that the player does with their whole body; null without that. */
  get gesture(): number | null {
    if (this.raid?.pastime.carries === 'dozing') return 0;
    return this.tug && this.tug.pastime.carries !== null ? this.tug.pastime.gesture : null;
  }

  /** Which way the camera looks by itself while the player is taken along; null for no way. */
  get outlook(): number | null {
    return this.hide?.pastime.outlook ?? this.tug?.pastime.outlook ?? null;
  }

  /** As whom the player goes now; 0 for themselves. */
  get guise(): number {
    return this.hide?.guise ?? 0;
  }

  /** Where one goes to learn what a game teaches; null for whatever is no game. */
  spotsFor(lesson: LessonId): readonly Spot[] | null {
    const { hiding, raid, tug } = this.#places;
    if (lesson === 'hide-and-seek') return this.hide?.pastime.deserted === false ? hiding : [];
    if (lesson === 'raid-garden') return this.raid?.pastime.deserted === false ? raid : [];
    if (lesson === 'tug-of-war') return this.tug?.pastime.deserted === false ? tug : [];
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
