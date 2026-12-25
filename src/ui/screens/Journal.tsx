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
  SecretList,
  StoryList,
} from '../components/JournalSections';
import { fill, strings } from '../strings';

interface JournalProps {
  readonly progress: ProgressView;
  readonly onWear: (id: OutfitId) => void;
  readonly onClose: () => void;
}

const text = strings.progress;

/** Everything the player has achieved and found, and what to wear. */
export function Journal({ progress, onWear, onClose }: JournalProps) {
  return (
    <Dialog role="dialog" tone="pause" title={text.journal.title} wide onEscape={onClose}>
      <div className="journal__top">
        <button
          type="button"
          className="button button--secondary"
          data-sound="back"
          onClick={onClose}
          autoFocus
        >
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
        <SecretList secrets={progress.secrets} />
        <KeepsakeGrid keepsakes={progress.keepsakes} />
        <PlaceList places={progress.places} />
        <RecordList records={progress.records} />
        <OutfitPicker outfits={progress.outfits} onWear={onWear} />
      </div>
      <p className={progress.saving === 'ok' ? 'journal__saving' : 'journal__saving is-trouble'}>
        {text.saving[progress.saving]}
      </p>
    </Dialog>
  );
}
