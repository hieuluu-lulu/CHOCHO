import { useId, useState } from 'react';
import type { CompanySource, ProgressSource } from '../../app/gameStore';
import type { OutfitId } from '../../data/outfits';
import type { GameSettings, QualityLevel } from '../../data/settings';
import { ConfirmDialog } from '../components/ConfirmDialog';
import { DogMascot } from '../components/DogMascot';
import { Icon } from '../components/Icon';
import { usePlayerName } from '../hooks/playerName';
import { useProgress } from '../hooks/useGameStatus';
import { strings } from '../strings';
import { CreditsScreen } from './CreditsScreen';
import { Journal } from './Journal';
import { NameScreen } from './NameScreen';
import { SettingsScreen } from './SettingsScreen';
import { TogetherScreen, type TogetherActions } from './TogetherScreen';

interface TitleScreenProps extends TogetherActions {
  readonly touch: boolean;
  readonly progress: ProgressSource;
  readonly settings: GameSettings;
  readonly quality: QualityLevel;
  readonly company: CompanySource;
  /** The room that the page was opened to go into. */
  readonly invite: string | null;
  /** Enters the game, with whatever progress there is. */
  readonly onPlay: () => void;
  /** Erases the progress and enters the game. */
  readonly onNewGame: () => void;
  readonly onWear: (id: OutfitId) => void;
  readonly onSettings: (change: Partial<GameSettings>) => void;
  readonly onErase: () => void;
}

/** `name` and `new-name` ask who plays, before the first game and before a new one. */
type Sheet =
  'menu' | 'name' | 'new-name' | 'together' | 'collection' | 'settings' | 'credits' | 'new-game';

const text = strings.menu.title;

/**
 * The main menu, over the village idling behind it. One press plays: "Chơi ngay" for whoever is
 * new, "Tiếp tục" for whoever has been here before. Starting over is asked about first.
 */
export function TitleScreen({
  touch,
  progress: source,
  settings,
  quality,
  company,
  invite,
  onPlay,
  onCreateRoom,
  onJoinRoom,
  onLeaveRoom,
  onNewGame,
  onWear,
  onSettings,
  onErase,
}: TitleScreenProps) {
  const progress = useProgress(source);
  const { name } = usePlayerName();
  const [sheet, setSheet] = useState<Sheet>(invite === null ? 'menu' : 'together');
  const hintId = useId();
  const open = (next: Sheet) => () => {
    setSheet(next);
  };
  const toMenu = open('menu');
  switch (sheet) {
    case 'name':
    case 'new-name':
      return <NameScreen onDone={sheet === 'name' ? onPlay : onNewGame} onClose={toMenu} />;
    case 'together':
      return (
        <TogetherScreen
          company={company}
          invite={invite}
          onCreateRoom={onCreateRoom}
          onJoinRoom={onJoinRoom}
          onLeaveRoom={onLeaveRoom}
          onPlay={onPlay}
          onClose={toMenu}
        />
      );
    case 'collection':
      return <Journal progress={progress} onWear={onWear} onClose={toMenu} />;
    case 'settings':
      return (
        <SettingsScreen
          settings={settings}
          quality={quality}
          touch={touch}
          onChange={onSettings}
          onErase={onErase}
          onClose={toMenu}
        />
      );
    case 'credits':
      return <CreditsScreen onClose={toMenu} />;
    case 'new-game':
      return (
        <ConfirmDialog
          title={text.newGameTitle}
          body={strings.progress.erase.body}
          confirm={text.newGameConfirm}
          cancel={strings.progress.erase.cancel}
          icon={<Icon name="trash" />}
          onConfirm={name === '' ? open('new-name') : onNewGame}
          onCancel={toMenu}
        />
      );
    case 'menu':
  }
  // Nobody goes into the village without a name.
  const play = name === '' ? open('name') : onPlay;
  return (
    <div className="screen title-screen">
      <section className="title">
        <div className="brand">
          <DogMascot mood="happy" />
          <h1 className="logo">
            <span className="logo__title">{strings.gameTitle}</span>
            <span className="logo__subtitle">{strings.gameSubtitle}</span>
          </h1>
        </div>
        <p className="title__tagline">{text.tagline}</p>
        <nav className="title__menu" aria-label={text.menu}>
          {progress.started ? (
            <>
              <button
                type="button"
                className="button title__primary"
                data-sound="confirm"
                onClick={play}
                autoFocus
              >
                <Icon name="play" />
                {text.continue}
              </button>
              <button type="button" className="button button--secondary" onClick={open('new-game')}>
                <Icon name="retry" />
                {text.newGame}
              </button>
            </>
          ) : (
            <>
              <button
                type="button"
                className="button title__primary"
                data-sound="confirm"
                onClick={play}
                autoFocus
              >
                <Icon name="play" />
                {text.play}
              </button>
              <button
                type="button"
                className="button button--secondary"
                disabled
                aria-describedby={hintId}
              >
                <Icon name="lock" />
                {text.continue}
              </button>
            </>
          )}
          <button type="button" className="button button--secondary" onClick={open('together')}>
            <Icon name="friends" />
            {strings.together.open}
          </button>
          <button type="button" className="button button--secondary" onClick={open('collection')}>
            <Icon name="book" />
            {text.collection}
          </button>
          <button type="button" className="button button--secondary" onClick={open('settings')}>
            <Icon name="gear" />
            {text.settings}
          </button>
          <button type="button" className="button button--quiet" onClick={open('credits')}>
            <Icon name="info" />
            {text.credits}
          </button>
        </nav>
        {!progress.started && (
          <p id={hintId} className="title__hint">
            {text.nothingSaved}
          </p>
        )}
      </section>
    </div>
  );
}
