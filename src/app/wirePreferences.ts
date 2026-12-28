import type { GameSettings, GraphicsQuality } from '../data/settings';
import { tetOn, type TetMode, type TetSeason } from '../data/tet';

interface PreferenceTargets {
  readonly settings: {
    readonly getSnapshot: () => GameSettings;
    readonly subscribe: (listener: () => void) => () => void;
  };
  readonly input: { setLook(sensitivity: number, invertY: boolean): void };
  readonly audio: {
    setVolumes(volumes: { master: number; music: number; sfx: number }): void;
  };
  readonly quality: { choose(quality: GraphicsQuality): void };
  readonly game: { setTet(season: TetSeason): void };
  /** What day it is for the player. */
  readonly today: () => Date;
}

/**
 * Makes the settings hold: applies them to the camera's turning, the three volumes, the
 * picture's quality and whether it is Tết, now and whenever one changes. What the UI itself shows of them, such as the
 * key hints and the joystick's size, it reads from the settings directly. Returns how to stop.
 */
export function wirePreferences({
  settings,
  input,
  audio,
  quality,
  game,
  today,
}: PreferenceTargets): () => void {
  let chosen: GraphicsQuality | null = null;
  let tet: TetMode | null = null;
  const apply = (): void => {
    const current = settings.getSnapshot();
    input.setLook(current.sensitivity, current.invertY);
    audio.setVolumes({
      master: current.masterVolume,
      music: current.musicVolume,
      sfx: current.sfxVolume,
    });
    // Choosing a quality starts `auto` over, so only a change of it is passed on.
    if (current.graphicsQuality !== chosen) {
      chosen = current.graphicsQuality;
      quality.choose(chosen);
    }
    if (current.tet !== tet) {
      tet = current.tet;
      game.setTet(tetOn(today(), tet));
    }
  };
  apply();
  return settings.subscribe(apply);
}
