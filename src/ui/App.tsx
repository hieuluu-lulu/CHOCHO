import { useMemo, useState } from 'react';
import type {
  CompanySource,
  CompassSource,
  GameplayHudSource,
  GameStatusSource,
  NameSource,
  ProgressSource,
  QualitySource,
  SettingsSource,
} from '../app/gameStore';
import { tetOn } from '../data/tet';
import type { OutfitId } from '../data/outfits';
import { JOYSTICK_SCALES, type GameSettings, type QualityLevel } from '../data/settings';
import type { GameStatus } from '../game/GameStatus';
import type { VirtualControls } from '../game/input/VirtualControls';
import { PlayerNameContext } from './hooks/playerName';
import { useGameStatus, useName, useQuality, useSettings } from './hooks/useGameStatus';
import { useTouchInput } from './hooks/useTouchInput';
import { PhotoScreen } from './photo/PhotoScreen';
import { PhotosContext, type Photos } from './photo/PhotosContext';
import { ErrorScreen } from './screens/ErrorScreen';
import { Hud } from './screens/Hud';
import { LoadingScreen } from './screens/LoadingScreen';
import { PauseOverlay } from './screens/PauseOverlay';
import { RecoveringOverlay } from './screens/RecoveringOverlay';
import { TitleScreen } from './screens/TitleScreen';
import type { TogetherActions } from './screens/TogetherScreen';

interface AppActions extends TogetherActions {
  /** Enters the game from the title, with whatever progress there is. */
  readonly onPlay: () => void;
  /** Goes into xóm chung, and into the game as soon as that worked. */
  readonly onStroll: () => void;
  /** Erases all progress and enters the game. */
  readonly onNewGame: () => void;
  readonly onPause: () => void;
  readonly onResume: () => void;
  readonly onRespawn: () => void;
  /** Says something to the friends in the room. False if it was not said. */
  readonly onSay: (text: string) => boolean;
  readonly onPhrase: (phrase: number) => boolean;
  /** Leaves the game for the title. */
  readonly onTitle: () => void;
  readonly onWear: (id: OutfitId) => void;
  /** The player calls their puppy something else. */
  readonly onRenamePuppy: (name: string) => void;
  readonly onSettings: (change: Partial<GameSettings>) => void;
  /** The player wants to be called something else. */
  readonly onRename: (name: string) => void;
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
  readonly company: CompanySource;
  /** The room that the page was opened to go into, from the link of an invitation. */
  readonly invite: string | null;
  readonly progress: ProgressSource;
  /** Whether it is Tết: then there is something more to say. */
  readonly festive: boolean;
}

interface AppProps extends Omit<ScreenProps, 'festive'> {
  readonly status: GameStatusSource;
  readonly playerName: NameSource;
  readonly settings: SettingsSource;
  /** The level of quality in use. */
  readonly quality: QualitySource;
  /** The postcards of this visit. */
  readonly photos?: Photos | undefined;
}

/** What the screens need of the settings, and of the device in use. */
interface Preferences {
  readonly touch: boolean;
  readonly settings: GameSettings;
  readonly quality: QualityLevel;
}

/** DOM overlay above the canvas. `data-phase` exposes the current phase to tests and tooling. */
export function App({
  status: source,
  playerName,
  settings,
  quality,
  invite,
  photos,
  onRename,
  ...props
}: AppProps) {
  const status = useGameStatus(source);
  const name = useName(playerName);
  const player = useMemo(() => ({ name, onRename }), [name, onRename]);
  const preferences: Preferences = {
    touch: useTouchInput(),
    settings: useSettings(settings),
    quality: useQuality(quality),
  };
  // An invitation is for the first visit to the title, not for coming back from the game.
  const [entered, setEntered] = useState(false);
  if (status.phase === 'running' && !entered) setEntered(true);
  const [today] = useState(() => new Date());
  const festive = tetOn(today, preferences.settings.tet).on;
  const screenProps = { ...props, onRename, festive, invite: entered ? null : invite };
  const screen = (
    <div data-phase={status.phase}>{renderScreen(status, preferences, screenProps)}</div>
  );
  return (
    <PlayerNameContext value={player}>
      {photos ? <PhotosContext value={photos}>{screen}</PhotosContext> : screen}
    </PlayerNameContext>
  );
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
          company={props.company}
          invite={props.invite}
          onPlay={props.onPlay}
          onStroll={props.onStroll}
          onCreateRoom={props.onCreateRoom}
          onJoinRoom={props.onJoinRoom}
          onLeaveRoom={props.onLeaveRoom}
          onNewGame={props.onNewGame}
          onWear={props.onWear}
          onRenamePuppy={props.onRenamePuppy}
          onSettings={props.onSettings}
          onErase={props.onErase}
        />
      );
    case 'running':
      return (
        <Hud
          touch={touch}
          festive={props.festive}
          hints={settings.controlHints}
          joystickScale={JOYSTICK_SCALES[settings.joystickSize]}
          controls={props.controls}
          hud={props.hud}
          compass={props.compass}
          company={props.company}
          onPause={props.onPause}
          onSay={props.onSay}
          onPhrase={props.onPhrase}
        />
      );
    case 'paused':
      if (status.picture === true) return <PhotoScreen />;
      return (
        <PauseOverlay
          naming={status.naming === true}
          touch={touch}
          progress={props.progress}
          hud={props.hud}
          settings={settings}
          quality={quality}
          company={props.company}
          onResume={props.onResume}
          onRespawn={props.onRespawn}
          onTitle={props.onTitle}
          onWear={props.onWear}
          onRenamePuppy={props.onRenamePuppy}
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
