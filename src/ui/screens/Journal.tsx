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
  PuppyCard,
  RecordList,
  SecretList,
  StoryList,
} from '../components/JournalSections';
import { AlbumSection } from '../photo/AlbumSection';
import { PhotoDialog } from '../photo/PhotoDialog';
import { usePhotos } from '../photo/PhotosContext';
import { fill, strings } from '../strings';
import { PuppyNameScreen } from './PuppyNameScreen';

interface JournalProps {
  readonly progress: ProgressView;
  readonly onWear: (id: OutfitId) => void;
  readonly onRenamePuppy: (name: string) => void;
  readonly onClose: () => void;
}

const text = strings.progress;

/** Everything the player has achieved and found, and what to wear. */
export function Journal({ progress, onWear, onRenamePuppy, onClose }: JournalProps) {
  const { puppy } = progress;
  const [naming, setNaming] = useState(false);
  const { cards } = usePhotos().album;
  const [opened, setOpened] = useState<number | null>(null);
  const card = cards.find(({ id }) => id === opened);
  if (naming && puppy !== null)
    return (
      <PuppyNameScreen
        name={puppy}
        onRename={onRenamePuppy}
        onClose={() => {
          setNaming(false);
        }}
      />
    );
  if (card)
    return (
      <PhotoDialog
        card={card}
        backTo="journal"
        onClose={() => {
          setOpened(null);
        }}
      />
    );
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
        <AlbumSection onOpen={setOpened} />
        <PlaceList places={progress.places} />
        <RecordList records={progress.records} />
        {puppy !== null && (
          <PuppyCard
            name={puppy}
            onRename={() => {
              setNaming(true);
            }}
          />
        )}
        <OutfitPicker outfits={progress.outfits} onWear={onWear} />
      </div>
      <p className={progress.saving === 'ok' ? 'journal__saving' : 'journal__saving is-trouble'}>
        {text.saving[progress.saving]}
      </p>
    </Dialog>
  );
}
