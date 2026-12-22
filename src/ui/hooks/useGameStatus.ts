import { useSyncExternalStore } from 'react';
import type { GameStatusSource } from '../../app/gameStore';
import type { GameStatus } from '../../game/GameStatus';

export function useGameStatus(source: GameStatusSource): GameStatus {
  return useSyncExternalStore(source.subscribe, source.getSnapshot);
}
