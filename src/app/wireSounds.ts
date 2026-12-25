import type { SoundCue } from '../game/audio/soundCues';
import { SOUND_CUES } from '../game/audio/soundCues';
import { isSuccess, type GameplayHud } from '../game/GameplayHud';
import type { GameStatus } from '../game/GameStatus';
import type { GameplayHudSource, GameStatusSource } from './gameStore';

interface SoundSources {
  readonly audio: {
    unlock(): void;
    update(): void;
    setAwake(awake: boolean): void;
    setTension(tension: number): void;
    setNight(night: boolean): void;
    play(cue: SoundCue): void;
  };
  /** The element the UI is rendered into: its buttons and inputs are heard. */
  readonly uiRoot: HTMLElement;
  readonly hud: GameplayHudSource;
  readonly status: GameStatusSource;
}

/** How often the tune is scheduled ahead, and how close together a slider may tick, in ms. */
const MUSIC_INTERVAL = 100;
const SLIDER_INTERVAL = 90;

function isCue(name: string | undefined): name is SoundCue {
  return name !== undefined && Object.hasOwn(SOUND_CUES, name);
}

/**
 * Makes the game heard: lets sound start at the first press, keeps the tune going, and plays the
 * short sounds of the UI and of the news of the play. Buttons tick; one marked `data-sound` says
 * otherwise, or `none`. The buttons of the game itself, on a touch screen, are silent. Returns
 * how to stop.
 */
export function wireSounds({ audio, uiRoot, hud, status }: SoundSources): () => void {
  const cleanup = new AbortController();
  const { signal } = cleanup;

  // Browsers let sound start only from a press or a key.
  const unlock = (): void => {
    audio.unlock();
  };
  window.addEventListener('pointerdown', unlock, { capture: true, signal });
  window.addEventListener('keydown', unlock, { capture: true, signal });
  document.addEventListener(
    'visibilitychange',
    () => {
      audio.setAwake(!document.hidden);
    },
    { signal },
  );
  const music = window.setInterval(() => {
    audio.update();
  }, MUSIC_INTERVAL);

  uiRoot.addEventListener(
    'click',
    (event) => {
      if (!(event.target instanceof Element)) return;
      const button = event.target.closest('button');
      if (!button || button.disabled) return;
      const named = button.dataset.sound;
      if (isCue(named)) audio.play(named);
      else if (named === undefined && button.matches('.button, .outfit')) audio.play('tick');
    },
    { signal },
  );
  // Sliders tick as they move, which is also how a volume is heard while it is set.
  let lastTick = -Infinity;
  uiRoot.addEventListener(
    'input',
    (event) => {
      if (
        !(event.target instanceof HTMLInputElement) &&
        !(event.target instanceof HTMLSelectElement)
      )
        return;
      if (event.timeStamp - lastTick < SLIDER_INTERVAL) return;
      lastTick = event.timeStamp;
      audio.play('tick');
    },
    { signal },
  );

  // News of the play: how a game with a dog ended, or something found or done.
  let last: GameplayHud = hud.getSnapshot();
  const stopHud = hud.subscribe(() => {
    const now = hud.getSnapshot();
    if (now.result && now.result !== last.result) {
      audio.play(isSuccess(now.result.outcome) ? 'win' : 'lose');
    } else if (now.news && now.news !== last.news && !now.result && now.news.kind !== 'day') {
      // A new part of the day is heard in the village itself.
      audio.play('chime');
    }
    // While a dog warns or a game with one runs, the tune and the village stand back.
    audio.setTension(now.warning || now.encounter ? 1 : 0);
    // Birds by day, and crickets once it is dark.
    audio.setNight(now.time?.part === 'night' || now.time?.part === 'evening');
    last = now;
  });
  let phase: GameStatus['phase'] = status.getSnapshot().phase;
  const stopStatus = status.subscribe(() => {
    const next = status.getSnapshot().phase;
    if (next === 'paused' && phase === 'running') audio.play('pause');
    phase = next;
  });

  return () => {
    cleanup.abort();
    window.clearInterval(music);
    stopHud();
    stopStatus();
  };
}
