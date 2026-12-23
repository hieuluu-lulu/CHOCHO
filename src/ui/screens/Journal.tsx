import { useState } from 'react';
import type { OutfitId } from '../../data/outfits';
import type { ProgressView } from '../../game/ProgressView';
import { Dialog } from '../components/Dialog';
import { Icon } from '../components/Icon';
import {
  KeepsakeGrid,
  MissionList,
  OutfitPicker,
  PlaceList,
  RecordList,
  StoryList,
} from '../components/JournalSections';
import { fill, strings } from '../strings';

interface JournalProps {
  readonly progress: ProgressView;
  readonly onWear: (id: OutfitId) => void;
  /** Forgets everything and starts over. */
  readonly onErase: () => void;
  readonly onClose: () => void;
}

const text = strings.progress;

/** Everything the player has achieved, what to wear, and the way to start over. */
export function Journal({ progress, onWear, onErase, onClose }: JournalProps) {
  const [erasing, setErasing] = useState(false);
  if (erasing) {
    return (
      <EraseDialog
        onConfirm={onErase}
        onCancel={() => {
          setErasing(false);
        }}
      />
    );
  }
  return (
    <Dialog role="dialog" tone="pause" title={text.journal.title} wide onEscape={onClose}>
      <div className="journal__top">
        <button type="button" className="button button--secondary" onClick={onClose} autoFocus>
          <Icon name="back" />
          {text.journal.back}
        </button>
        <p className="journal__score">
          <Icon name="paw" />
          {fill(text.journal.score, { score: progress.score })}
        </p>
      </div>
      <div className="journal">
        <StoryList story={progress.story} />
        <MissionList missions={progress.missions} />
        <KeepsakeGrid keepsakes={progress.keepsakes} />
        <PlaceList places={progress.places} />
        <RecordList records={progress.records} />
        <OutfitPicker outfits={progress.outfits} onWear={onWear} />
      </div>
      <p className={progress.saving === 'ok' ? 'journal__saving' : 'journal__saving is-trouble'}>
        {text.saving[progress.saving]}
      </p>
      <button
        type="button"
        className="button button--quiet"
        onClick={() => {
          setErasing(true);
        }}
      >
        <Icon name="trash" />
        {text.journal.erase}
      </button>
    </Dialog>
  );
}

/** Asks first; the safe answer has the focus. */
function EraseDialog({
  onConfirm,
  onCancel,
}: {
  readonly onConfirm: () => void;
  readonly onCancel: () => void;
}) {
  return (
    <Dialog role="alertdialog" tone="pause" title={text.erase.title} onEscape={onCancel}>
      <p>{text.erase.body}</p>
      <div className="button-row">
        <button type="button" className="button button--secondary" onClick={onCancel} autoFocus>
          {text.erase.cancel}
        </button>
        <button type="button" className="button" onClick={onConfirm}>
          <Icon name="trash" />
          {text.erase.confirm}
        </button>
      </div>
    </Dialog>
  );
}
