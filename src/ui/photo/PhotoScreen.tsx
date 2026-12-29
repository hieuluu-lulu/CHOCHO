import { PhotoDialog } from './PhotoDialog';
import { usePhotos } from './PhotosContext';

/** The game stands still while the player looks at a photo: their own, or that of a friend. */
export function PhotoScreen() {
  const { album, onAnother, onClose } = usePhotos();
  const card = album.cards.find(({ id }) => id === album.shown) ?? null;
  const isOwn = card === null || card.by === null;
  return (
    <PhotoDialog
      card={card}
      onAnother={isOwn ? onAnother : undefined}
      onClose={onClose}
      backTo="game"
    />
  );
}
