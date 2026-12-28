import type { Object3D } from 'three';
import type { RaidRequest, RaidState } from '../../shared/gardenRaid';
import type { HideRequest, HideState } from '../../shared/hideAndSeek';
import type { Lure } from '../../shared/protocol';
import type { Report } from '../../shared/report';
import type { TugRequest, TugState } from '../../shared/tugOfWar';
import type { CompassView } from '../../src/game/CompassView';
import { ProgressSystem } from '../../src/game/systems/ProgressSystem';
import type { SoundRequest } from '../../src/game/systems/SoundDirector';
import type { Company, Friend, Saying } from '../../src/net/Company';
import { RemoteTrack } from '../../src/net/RemoteTrack';
import { NeighborhoodScene } from '../../src/scenes/NeighborhoodScene';
import { actionsWith } from './actionsWith';
import { createFakeAssets } from './fakeAssets';

export const DT = 1 / 60;

/** A friend as the test has them: it says what they say, and whether they are away. */
export type Guest = { -readonly [Key in keyof Friend]: Friend[Key] };

/** The hamlet with a room that the test fills, and what the scene reports to it. */
export function together(seat: number | null = 0) {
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
    open: boolean;
    clock: number | null;
  } = {
    ...{ seat, friends: [], keepers: null, said: null, open: false, clock: null },
    ...{ hide: null, raid: null, tug: null },
  };
  /** The dogs that the scene has asked for, and the sandals it told others of. */
  const taken: number[] = [];
  const lures: Lure[] = [];
  /** What it has asked the server for in a game of trốn tìm, hái trộm rau or kéo co. */
  const asked: HideRequest[] = [];
  const raided: RaidRequest[] = [];
  const tugged: TugRequest[] = [];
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
  };
  const compass: CompassView[] = [];
  const progress = new ProgressSystem();
  const scene = new NeighborhoodScene(createFakeAssets(), {
    company,
    progress,
    playerName: () => 'Tí',
    onCompass: (view) => compass.push(view),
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
    scene,
    room,
    told,
    taken,
    lures,
    asked,
    raided,
    tugged,
    thrown,
    sounds,
    compass,
    progress,
    run,
    invite,
    figures,
  };
}
