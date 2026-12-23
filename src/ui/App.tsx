import type { GameplayHudSource, GameStatusSource, ProgressSource } from '../app/gameStore';
import type { OutfitId } from '../data/outfits';
import type { GameStatus } from '../game/GameStatus';
import type { VirtualControls } from '../game/input/VirtualControls';
import { useGameStatus } from './hooks/useGameStatus';
import { useTouchInput } from './hooks/useTouchInput';
import { ErrorScreen } from './screens/ErrorScreen';
import { Hud } from './screens/Hud';
import { LoadingScreen } from './screens/LoadingScreen';
import { PauseOverlay } from './screens/PauseOverlay';
import { RecoveringOverlay } from './screens/RecoveringOverlay';

interface AppActions {
  readonly onPause: () => void;
  readonly onResume: () => void;
  readonly onRespawn: () => void;
  readonly onWear: (id: OutfitId) => void;
  /** Erases all progress and starts over. */
  readonly onErase: () => void;
  readonly onRetry: () => void;
  readonly onReload: () => void;
}

interface ScreenProps extends AppActions {
  readonly controls: VirtualControls;
  /** What the HUD shows of the play. */
  readonly hud: GameplayHudSource;
  readonly progress: ProgressSource;
}

interface AppProps extends ScreenProps {
  readonly status: GameStatusSource;
}

/** DOM overlay above the canvas. `data-phase` exposes the current phase to tests and tooling. */
export function App({ status: source, ...props }: AppProps) {
  const status = useGameStatus(source);
  const touch = useTouchInput();
  return <div data-phase={status.phase}>{renderScreen(status, touch, props)}</div>;
}

function renderScreen(status: GameStatus, touch: boolean, props: ScreenProps) {
  switch (status.phase) {
    case 'booting':
      return <LoadingScreen />;
    case 'loading':
      return <LoadingScreen progress={status.progress} />;
    case 'running':
      return (
        <Hud touch={touch} controls={props.controls} hud={props.hud} onPause={props.onPause} />
      );
    case 'paused':
      return (
        <PauseOverlay
          touch={touch}
          progress={props.progress}
          onResume={props.onResume}
          onRespawn={props.onRespawn}
          onWear={props.onWear}
          onErase={props.onErase}
        />
      );
    case 'recovering':
      return <RecoveringOverlay onReload={props.onReload} />;
    case 'error':
      return <ErrorScreen failure={status.failure} onRetry={props.onRetry} />;
  }
}
