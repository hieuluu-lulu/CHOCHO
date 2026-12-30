import type { GameplayHud } from '../../src/game/GameplayHud';
import type { PlayerActions } from '../../src/game/input/PlayerActions';
import { ProgressSystem } from '../../src/game/systems/ProgressSystem';
import type { SoundRequest } from '../../src/game/systems/SoundDirector';
import type { Area } from '../../src/game/world/Area';
import { createNeighborhood } from '../../src/game/world/neighborhood/createNeighborhood';
import { AreaScene } from '../../src/scenes/AreaScene';
import { actionsWith } from './actionsWith';
import { createFakeAssets } from './fakeAssets';

const DT = 1 / 60;

/** The hamlet with a player who starts at a spot, alone and without anybody looking at it. */
export function playAlone(
  spawn: Partial<Area['spawn']> & { x: number; z: number },
  changes: Partial<Area> = {},
) {
  const huds: GameplayHud[] = [];
  const sounds: SoundRequest[] = [];
  const progress = new ProgressSystem();
  const area = {
    ...createNeighborhood(createFakeAssets()),
    spawn: { y: 0, yaw: 0, ...spawn },
    ...changes,
  };
  const scene = new AreaScene(area, {
    progress,
    onHud: (hud) => huds.push(hud),
    onSound: (sound) => sounds.push(sound),
  });
  const run = (seconds: number, actions: Partial<PlayerActions> = {}): void => {
    for (let step = 0; step < Math.round(seconds / DT); step += 1) {
      scene.update(DT, actionsWith(actions));
      // Nobody looks at it: now and then is enough.
      if (step % 6 === 0) scene.interpolate(1);
    }
  };
  const ask = (name: string): unknown => scene.debugInfo()[name];
  const read = (name: string): number => Number(ask(name));
  const hud = (): GameplayHud => {
    const last = huds.at(-1);
    if (!last) throw new Error('Nothing published');
    return last;
  };
  const until = (
    what: string,
    so: () => boolean,
    limit = 30,
    input: Partial<PlayerActions> | (() => Partial<PlayerActions>) = {},
  ): void => {
    for (let step = 0; step < limit / DT; step += 1) {
      if (so()) return;
      run(DT, typeof input === 'function' ? input() : input);
    }
    throw new Error(`Never happened: ${what} (${String(hud().pastime?.line)})`);
  };
  /** Input that moves the player towards a spot, whichever way the camera looks. */
  const towards = (tx: number, tz: number): Partial<PlayerActions> => {
    const [dx, dz] = [tx - read('x'), tz - read('z')];
    const length = Math.max(Math.hypot(dx, dz), 1e-6);
    const yaw = read('cameraYaw');
    return {
      moveX: (dx * Math.cos(yaw) - dz * Math.sin(yaw)) / length,
      moveY: (-dx * Math.sin(yaw) - dz * Math.cos(yaw)) / length,
    };
  };
  return { scene, progress, sounds, run, ask, read, hud, until, towards };
}

export type Alone = ReturnType<typeof playAlone>;
