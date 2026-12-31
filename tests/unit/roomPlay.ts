import type { ChoiState } from '../../shared/baiChoi';
import type { HeistRequest, HeistState } from '../../shared/sandalHeist';
import type { Object3D } from 'three';
import type { MatchRequest, MatchState } from '../../shared/footballMatch';
import type { RaceRequest, RaceState } from '../../shared/boatRace';
import type { RaidRequest, RaidState } from '../../shared/gardenRaid';
import type { BikeRequest, BikeState } from '../../shared/bikeRace';
import type { HideRequest, HideState } from '../../shared/hideAndSeek';
import type { PhotoRequest } from '../../shared/photo';
import type { Lure } from '../../shared/protocol';
import type { Report } from '../../shared/report';
import type { TugRequest, TugState } from '../../shared/tugOfWar';
import type { CompassView } from '../../src/game/CompassView';
import type { GameplayHud } from '../../src/game/GameplayHud';
import { ProgressSystem } from '../../src/game/systems/ProgressSystem';
import type { SoundRequest } from '../../src/game/systems/SoundDirector';
import type { Area } from '../../src/game/world/Area';
import { createNeighborhood } from '../../src/game/world/neighborhood/createNeighborhood';
import type { CareDone, Company, Friend, FriendCamera, Saying } from '../../src/net/Company';
import { RemoteTrack } from '../../src/net/RemoteTrack';
import { AreaScene, type AreaSceneOptions } from '../../src/scenes/AreaScene';
import { actionsWith } from './actionsWith';
import { createFakeAssets } from './fakeAssets';

export const DT = 1 / 60;

/** A friend as the test has them: it says what they say, and whether they are away. */
export type Guest = { -readonly [Key in keyof Friend]: Friend[Key] };

/**
 * The hamlet with a room that the test fills, and what the scene reports to it. The player starts
 * out at `spawn`, or else by the gate; `more` is what else the scene is told from outside.
 */
export function together(
  seat: number | null = 0,
  spawn?: Area['spawn'],
  more: Partial<AreaSceneOptions> = {},
) {
  const told: Report[] = [];
  const sounds: SoundRequest[] = [];
  const room: {
    seat: number | null;
    friends: Friend[];
    keepers: number[] | null;
    said: Saying | null;
    hide: HideState | null;
    raid: RaidState | null;
    tug: TugState | null;
    match: MatchState | null;
    race: RaceState | null;
    bikes: BikeState | null;
    choi: ChoiState | null;
    heist: HeistState | null;
    open: boolean;
    clock: number | null;
    cameras: readonly FriendCamera[];
  } = {
    ...{ seat, friends: [], keepers: null, said: null, open: false, clock: null },
    ...{
      hide: null,
      raid: null,
      tug: null,
      match: null,
      race: null,
      bikes: null,
      choi: null,
      heist: null,
      cameras: [],
    },
  };
  /** The dogs that the scene has asked for, and the sandals it told others of. */
  const taken: number[] = [];
  const lures: Lure[] = [];
  /** What it has done for the animals of others, and what they have done for the player's. */
  const cared: CareDone[] = [];
  const helped: CareDone[] = [];
  /** What it has asked the server for in one of the games: trốn tìm, hái trộm rau, kéo co and so on. */
  const asked: HideRequest[] = [];
  const raided: RaidRequest[] = [];
  const heisted: HeistRequest[] = [];
  const tugged: TugRequest[] = [];
  const matched: MatchRequest[] = [];
  const rowed: RaceRequest[] = [];
  const raced: BikeRequest[] = [];
  /** And what it has told of the player's camera. */
  const photographed: PhotoRequest[] = [];
  /** Sandals of friends that are yet to be told to the scene. */
  const thrown: Lure[] = [];
  const company: Company = {
    get seat() {
      return room.seat;
    },
    get open() {
      return room.open;
    },
    get clock() {
      return room.clock;
    },
    get friends() {
      return room.friends;
    },
    get keepers() {
      return room.keepers;
    },
    report: (report) => {
      told.push(structuredClone(report));
    },
    take: (dog) => {
      taken.push(dog);
    },
    care: (to, deed) => {
      cared.push({ seat: to, deed });
    },
    nextCare: () => helped.shift() ?? null,
    lure: (dog, x, z) => {
      lures.push({ type: 'lure', dog, x, z });
    },
    nextLure: () => thrown.shift() ?? null,
    get said() {
      return room.said;
    },
    get hide() {
      return room.hide;
    },
    askHide: (request) => {
      asked.push(request);
    },
    get raid() {
      return room.raid;
    },
    askRaid: (request) => {
      raided.push(request);
    },
    get tug() {
      return room.tug;
    },
    askTug: (request) => {
      tugged.push(request);
    },
    get match() {
      return room.match;
    },
    askMatch: (request) => {
      matched.push(request);
    },
    tellPitch: () => undefined,
    tellBoot: () => undefined,
    nextFrame: () => null,
    nextBoot: () => null,
    get race() {
      return room.race;
    },
    askRace: (request) => {
      rowed.push(request);
    },
    get cameras() {
      return room.cameras;
    },
    photograph: (request) => {
      photographed.push(request);
    },
    get bikes() {
      return room.bikes;
    },
    askBikes: (request) => {
      raced.push(request);
    },
    get choi() {
      return room.choi;
    },
    askChoi: () => undefined,
    get heist() {
      return room.heist;
    },
    askHeist: (request) => {
      heisted.push(request);
    },
  };
  const compass: CompassView[] = [];
  const huds: GameplayHud[] = [];
  const progress = new ProgressSystem();
  const area = createNeighborhood(createFakeAssets());
  const scene = new AreaScene(spawn ? { ...area, spawn } : area, {
    ...more,
    company,
    progress,
    playerName: () => 'Tí',
    onCompass: (view) => compass.push(view),
    onHud: (hud) => huds.push(hud),
    onSound: (sound) => sounds.push(sound),
  });
  const run = (seconds: number, actions = {}): void => {
    for (let step = 0; step < Math.round(seconds / DT); step += 1) {
      scene.update(DT, actionsWith(actions));
      scene.interpolate(1);
    }
  };
  const invite = (at: number, name = 'Na'): Guest => {
    const track = new RemoteTrack();
    const friend: Guest = { seat: at, name, away: false, puppy: '', track, said: null };
    room.friends = [...room.friends, friend];
    return friend;
  };
  /** The friends as they are drawn, one after the other. */
  const figures = (): Object3D[] =>
    (scene.scene.getObjectByName('company')?.children ?? []).filter(
      ({ name }) => name === 'friend',
    );
  return {
    area,
    scene,
    room,
    told,
    taken,
    lures,
    asked,
    raided,
    tugged,
    matched,
    rowed,
    photographed,
    raced,
    thrown,
    cared,
    helped,
    sounds,
    compass,
    huds,
    progress,
    run,
    invite,
    figures,
  };
}
