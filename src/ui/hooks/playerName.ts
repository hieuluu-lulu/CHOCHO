import { createContext, useContext } from 'react';
import { strings } from '../strings';

/** What the player is called, and how to change it. */
export interface PlayerName {
  /** Empty until they have been asked. */
  readonly name: string;
  readonly onRename: (name: string) => void;
}

/** So many screens speak of the player that it is not handed down through all of them. */
export const PlayerNameContext = createContext<PlayerName>({
  name: '',
  onRename: () => undefined,
});

export const usePlayerName = (): PlayerName => useContext(PlayerNameContext);

/** What others call the player: by name, or somehow, for as long as nobody knows it. */
export const useCalled = (): string => usePlayerName().name || strings.menu.name.someone;
