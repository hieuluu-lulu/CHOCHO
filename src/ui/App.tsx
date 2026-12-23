import type {
  CompassSource,
  GameplayHudSource,
  GameStatusSource,
  ProgressSource,
  QualitySource,
  SettingsSource,
} from '../app/gameStore';
import type { OutfitId } from '../data/outfits';
import { JOYSTICK_SCALES, type GameSettings, type QualityLevel } from '../data/settings';
import type { GameStatus } from '../game/GameStatus';
import type { VirtualControls } from '../game/input/VirtualControls';
import { useGameStatus, useQuality, useSettings } from './hooks/useGameStatus';
import { useTouchInput } from './hooks/useTouchInput';
import { ErrorScreen } from './screens/ErrorScreen';
import { Hud } from './screens/Hud';
import { LoadingScreen } from './screens/LoadingScreen';
import { PauseOverlay } from './screens/PauseOverlay';
import { RecoveringOverlay } from './screens/RecoveringOverlay';
import { TitleScreen } from './screens/TitleScreen';

interface AppActions {
  /** Enters the game from the title, with whatever progress there is. */
  readonly onPlay: () => void;
  /** Erases all progress and enters the game. */
  readonly onNewGame: () => void;
  readonly onPause: () => void;
  readonly onResume: () => void;
  readonly onRespawn: () => void;
  /** Leaves the game for the title. */
  readonly onTitle: () => void;
  readonly onWear: (id: OutfitId) => void;
  readonly onSettings: (change: Partial<GameSettings>) => void;
  /** Erases all progress and starts over where the player is: in the game, or at the title. */
  readonly onErase: () => void;
  readonly onRetry: () => void;
  readonly onReload: () => void;
}

interface ScreenProps extends AppActions {
  readonly controls: VirtualControls;
  /** What the HUD shows of the play. */
  readonly hud: GameplayHudSource;
  readonly compass: CompassSource;
  readonly progress: ProgressSource;
}

interface AppProps extends ScreenProps {
  readonly status: GameStatusSource;
  readonly settings: SettingsSource;
  /** The level of quality in use. */
  readonly quality: QualitySource;
}

/** What the screens need of the settings, and of the device in use. */
interface Preferences {
  readonly touch: boolean;
  readonly settings: GameSettings;
  readonly quality: QualityLevel;
}

/** DOM overlay above the canvas. `data-phase` exposes the current phase to tests and tooling. */
export function App({ status: source, settings, quality, ...props }: AppProps) {
  const status = useGameStatus(source);
  const preferences: Preferences = {
    touch: useTouchInput(),
    settings: useSettings(settings),
    quality: useQuality(quality),
  };
  return <div data-phase={status.phase}>{renderScreen(status, preferences, props)}</div>;
}

function renderScreen(
  status: GameStatus,
  { touch, settings, quality }: Preferences,
  props: ScreenProps,
) {
  switch (status.phase) {
    case 'booting':
      return <LoadingScreen />;
    case 'loading':
      return <LoadingScreen progress={status.progress} />;
    case 'title':
      return (
        <TitleScreen
          touch={touch}
          progress={props.progress}
          settings={settings}
          quality={quality}
          onPlay={props.onPlay}
          onNewGame={props.onNewGame}
          onWear={props.onWear}
          onSettings={props.onSettings}
          onErase={props.onErase}
        />
      );
    case 'running':
      return (
        <Hud
          touch={touch}
          hints={settings.controlHints}
          joystickScale={JOYSTICK_SCALES[settings.joystickSize]}
          controls={props.controls}
          hud={props.hud}
          compass={props.compass}
          onPause={props.onPause}
        />
      );
    case 'paused':
      return (
        <PauseOverlay
          touch={touch}
          progress={props.progress}
          hud={props.hud}
          settings={settings}
          quality={quality}
          onResume={props.onResume}
          onRespawn={props.onRespawn}
          onTitle={props.onTitle}
          onWear={props.onWear}
          onSettings={props.onSettings}
          onErase={props.onErase}
        />
      );
    case 'recovering':
      return <RecoveringOverlay onReload={props.onReload} />;
    case 'error':
      return <ErrorScreen failure={status.failure} onRetry={props.onRetry} />;
  }
}
