import { createContext, useContext, useSyncExternalStore } from 'react';
import { EMPTY_ALBUM, type AlbumSource, type AlbumView } from './AlbumView';

/** The postcards of this visit, and what can be done with the one that is open. */
export interface Photos {
  readonly source: AlbumSource;
  /** Stops the game for a look at one of them. */
  readonly onOpen: (id: number) => void;
  /** Not now: it stays in the journal. */
  readonly onDismiss: () => void;
  /** Back before the camera, for another picture. */
  readonly onAnother: () => void;
  /** Back to the game. */
  readonly onClose: () => void;
}

const nothing = (): void => undefined;

/** The HUD, the journal and the dialog all speak of photos: it is not handed down through all. */
export const PhotosContext = createContext<Photos>({
  source: { getSnapshot: () => EMPTY_ALBUM, subscribe: () => nothing },
  onOpen: nothing,
  onDismiss: nothing,
  onAnother: nothing,
  onClose: nothing,
});

export function usePhotos(): Photos & { readonly album: AlbumView } {
  const photos = useContext(PhotosContext);
  const { source } = photos;
  return { ...photos, album: useSyncExternalStore(source.subscribe, source.getSnapshot) };
}
