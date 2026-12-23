import { useState } from 'react';
import type { ProgressSource } from '../../app/gameStore';
import type { OutfitId } from '../../data/outfits';
import { ControlHints } from '../components/ControlHints';
import { Dialog } from '../components/Dialog';
import { Icon } from '../components/Icon';
import { useProgress } from '../hooks/useGameStatus';
import { strings } from '../strings';
import { Journal } from './Journal';

interface PauseOverlayProps {
  /** The input device in use when the game was paused. */
  readonly touch: boolean;
  readonly progress: ProgressSource;
  readonly onResume: () => void;
  readonly onRespawn: () => void;
  readonly onWear: (id: OutfitId) => void;
  readonly onErase: () => void;
}

export function PauseOverlay({
  touch,
  progress: source,
  onResume,
  onRespawn,
  onWear,
  onErase,
}: PauseOverlayProps) {
  const progress = useProgress(source);
  const [journalOpen, setJournalOpen] = useState(false);
  // The hints stay as they were when the dialog opened. The two lists differ in height, so swapping
  // them on the first press of another device moved the buttons away from under that very press.
  const [touchHints] = useState(touch);
  if (journalOpen) {
    return (
      <Journal
        progress={progress}
        onWear={onWear}
        onErase={onErase}
        onClose={() => {
          setJournalOpen(false);
        }}
      />
    );
  }
  return (
    <Dialog role="dialog" tone="pause" title={strings.paused.title}>
      <div className="button-row">
        <button type="button" className="button" onClick={onResume} autoFocus>
          <Icon name="play" />
          {strings.paused.resume}
        </button>
        <button type="button" className="button button--secondary" onClick={onRespawn}>
          <Icon name="home" />
          {strings.paused.respawn}
        </button>
        <button
          type="button"
          className="button button--secondary"
          onClick={() => {
            setJournalOpen(true);
          }}
        >
          <Icon name="book" />
          {strings.progress.journal.open}
        </button>
      </div>
      <ControlHints
        label={strings.paused.controls}
        hints={touchHints ? strings.controls.touch : strings.controls.desktop}
      />
    </Dialog>
  );
}
