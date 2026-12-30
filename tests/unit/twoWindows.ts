import type { StoryFlag } from '../../src/data/storyFlags';
import type { GameplayHud } from '../../src/game/GameplayHud';
import type { PlayerActions } from '../../src/game/input/PlayerActions';
import { ProgressSystem } from '../../src/game/systems/ProgressSystem';
import type { SoundRequest } from '../../src/game/systems/SoundDirector';
import type { Area } from '../../src/game/world/Area';
import { createNeighborhood } from '../../src/game/world/neighborhood/createNeighborhood';
import { RoomClient } from '../../src/net/RoomClient';
import type { OpenWire } from '../../src/net/Wire';
import { AreaScene } from '../../src/scenes/AreaScene';
import { actionsWith } from './actionsWith';
import { createFakeAssets } from './fakeAssets';
import { createHall } from './fakeRoom';
import { createWires } from './fakeWires';

export const DT = 1 / 60;

/** Where the players start out, and what else is to be different from the hamlet as it is. */
export type Changes = Partial<Pick<Area, 'spawn' | 'bicycle' | 'stands'>>;

/** One of the windows of the game: its scene, and somebody who steers the player in it. */
export function openWindow(open: OpenWire, changes: Changes, flags: readonly StoryFlag[]) {
  const room = new RoomClient(open);
  const huds: GameplayHud[] = [];
  const progress = new ProgressSystem();
  for (const flag of flags) progress.mark(flag);
  const sounds: SoundRequest[] = [];
  const area = { ...createNeighborhood(createFakeAssets()), ...changes };
  const scene = new AreaScene(area, {
    company: room,
    progress,
    onHud: (hud) => huds.push(hud),
    onSound: (sound) => sounds.push(sound),
  });
  const read = (name: string): number => Number(scene.debugInfo()[name]);
  const hud = (): GameplayHud => {
    const last = huds.at(-1);
    if (!last) throw new Error('Nothing published');
    return last;
  };
  /** Input that moves the player straight towards a spot, whichever way the camera looks. */
  const towards = (x: number, z: number, sprint = false): Partial<PlayerActions> => {
    const [dx, dz] = [x - read('x'), z - read('z')];
    const length = Math.max(Math.hypot(dx, dz), 1e-6);
    const yaw = read('cameraYaw');
    return {
      moveX: (dx * Math.cos(yaw) - dz * Math.sin(yaw)) / length,
      moveY: (-dx * Math.sin(yaw) - dz * Math.cos(yaw)) / length,
      sprint,
    };
  };
  const distanceTo = (x: number, z: number): number => Math.hypot(x - read('x'), z - read('z'));
  return { room, scene, progress, sounds, read, hud, towards, distanceTo };
}

export type GameWindow = ReturnType<typeof openWindow>;
type Input = Partial<PlayerActions> | (() => Partial<PlayerActions>);
const IDLE: Input = {};

/**
 * Tí and Na in one room, each in a window of their own, with the real server between them. For
 * both of them `flags` have happened in the story before they met. Na may start out elsewhere.
 */
export async function twoWindows(
  changes: Changes = {},
  flags: readonly StoryFlag[] = [],
  forNa: Changes = changes,
) {
  const { hall, clock } = createHall();
  const wires = createWires(hall);
  const enter = (own: Changes): GameWindow => openWindow(wires.open, own, flags);
  const [ti, na] = [enter(changes), enter(forNa)];
  if (!(await ti.room.create('Tí'))) throw new Error('No room');
  if (!(await na.room.join(ti.room.getSnapshot().code ?? '', 'Na'))) throw new Error('Not let in');
  for (const { room, scene } of [ti, na]) {
    room.setAway(false);
    // Everybody has a spot of their own at the spawn, now that there is a room.
    scene.respawnPlayer();
  }
  const step = (tis: Input = IDLE, nas: Input = IDLE): void => {
    clock.now += DT;
    hall.tick(DT);
    for (const [{ scene }, input] of [
      [ti, tis],
      [na, nas],
    ] as const) {
      scene.update(DT, actionsWith(typeof input === 'function' ? input() : input));
      scene.interpolate(1);
    }
  };
  const run = (seconds: number, tis: Input = IDLE, nas: Input = IDLE): void => {
    for (let index = 0; index < Math.round(seconds / DT); index += 1) step(tis, nas);
  };
  /** Steps until something is so. Returns after how many seconds; fails if it never is. */
  const until = (
    what: string,
    condition: () => boolean,
    limit = 20,
    tis: Input = IDLE,
    nas: Input = IDLE,
  ): number => {
    for (let index = 0; index < limit / DT; index += 1) {
      if (condition()) return index * DT;
      step(tis, nas);
    }
    throw new Error(`Never happened: ${what}`);
  };
  const dispose = (): void => {
    for (const { room, scene } of [ti, na]) {
      room.leave();
      scene.dispose();
    }
  };
  return { ti, na, step, run, until, dispose, wires };
}
