import { useState } from 'react';
import type { CompanySource, GameplayHudSource, ProgressSource } from '../../app/gameStore';
import type { OutfitId } from '../../data/outfits';
import type { GameSettings, QualityLevel } from '../../data/settings';
import { ConfirmDialog } from '../components/ConfirmDialog';
import { ControlHints } from '../components/ControlHints';
import { Dialog } from '../components/Dialog';
import { Icon } from '../components/Icon';
import { InvitePanel } from '../components/InvitePanel';
import { useCompany, useGameplayHud, useProgress } from '../hooks/useGameStatus';
import { strings } from '../strings';
import { Journal } from './Journal';
import { PuppyNameScreen } from './PuppyNameScreen';
import { SettingsScreen } from './SettingsScreen';

interface PauseOverlayProps {
  /** The game only waits for another name for the puppy, and goes on after that. */
  readonly naming: boolean;
  /** The input device in use when the game was paused. */
  readonly touch: boolean;
  readonly progress: ProgressSource;
  /** The play as it was paused: whether a game with a dog is running. */
  readonly hud: GameplayHudSource;
  readonly settings: GameSettings;
  readonly quality: QualityLevel;
  /** Friends can still be asked in. */
  readonly company: CompanySource;
  readonly onResume: () => void;
  /** Back to the safe spawn, giving up a game that is running. */
  readonly onRespawn: () => void;
  /** To the main menu, and out of the room. */
  readonly onTitle: () => void;
  readonly onWear: (id: OutfitId) => void;
  readonly onRenamePuppy: (name: string) => void;
  readonly onSettings: (change: Partial<GameSettings>) => void;
  readonly onErase: () => void;
}

/** `respawn` and `title` wait for the answer to "give up the game that is running?". */
type Sheet = 'menu' | 'journal' | 'settings' | 'respawn' | 'title';

const text = strings.menu.paused;

export function PauseOverlay({
  naming,
  touch,
  progress: source,
  hud,
  settings,
  quality,
  company,
  onResume,
  onRespawn,
  onTitle,
  onWear,
  onRenamePuppy,
  onSettings,
  onErase,
}: PauseOverlayProps) {
  const progress = useProgress(source);
  const { encounter } = useGameplayHud(hud);
  const { code, open: isVillage } = useCompany(company);
  const wayOut = isVillage ? strings.village.leave : text.toTitleFromRoom;
  const [sheet, setSheet] = useState<Sheet>('menu');
  // The hints stay as they were when the dialog opened. The two lists differ in height, so swapping
  // them on the first press of another device moved the buttons away from under that very press.
  const [touchHints] = useState(touch);
  const toMenu = (): void => {
    setSheet('menu');
  };
  /** What gives up a running game asks first; with none running there is nothing to lose. */
  const leave = (how: 'respawn' | 'title', go: () => void) => () => {
    if (encounter) setSheet(how);
    else go();
  };
  if (naming && progress.puppy !== null)
    return <PuppyNameScreen name={progress.puppy} onRename={onRenamePuppy} onClose={onResume} />;
  switch (sheet) {
    case 'journal':
      return (
        <Journal
          progress={progress}
          onWear={onWear}
          onRenamePuppy={onRenamePuppy}
          onClose={toMenu}
        />
      );
    case 'settings':
      return (
        <SettingsScreen
          settings={settings}
          quality={quality}
          touch={touchHints}
          onChange={onSettings}
          onErase={onErase}
          onClose={toMenu}
        />
      );
    case 'respawn':
    case 'title':
      return (
        <ConfirmDialog
          title={text.leaveTitle}
          body={text.leaveBody}
          confirm={text.leaveConfirm}
          cancel={text.leaveCancel}
          onConfirm={sheet === 'respawn' ? onRespawn : onTitle}
          onCancel={toMenu}
        />
      );
    case 'menu':
  }
  const open = (next: Sheet) => () => {
    setSheet(next);
  };
  return (
    <Dialog role="dialog" tone="pause" title={strings.paused.title}>
      {isVillage && <p className="invite__caption">{strings.village.invite}</p>}
      {code !== null && <InvitePanel code={code} small />}
      <div className="button-row">
        <button type="button" className="button" data-sound="confirm" onClick={onResume} autoFocus>
          <Icon name="play" />
          {strings.paused.resume}
        </button>
        <button
          type="button"
          className="button button--secondary"
          onClick={leave('respawn', onRespawn)}
        >
          <Icon name="home" />
          {strings.paused.respawn}
        </button>
        <button type="button" className="button button--secondary" onClick={open('journal')}>
          <Icon name="book" />
          {strings.progress.journal.open}
        </button>
        <button type="button" className="button button--secondary" onClick={open('settings')}>
          <Icon name="gear" />
          {text.settings}
        </button>
        <button
          type="button"
          className="button button--secondary"
          data-sound="back"
          onClick={leave('title', onTitle)}
        >
          <Icon name="back" />
          {code === null ? text.toTitle : wayOut}
        </button>
      </div>
      <ControlHints
        label={strings.paused.controls}
        hints={touchHints ? strings.controls.touch : strings.controls.desktop}
      />
    </Dialog>
  );
}
