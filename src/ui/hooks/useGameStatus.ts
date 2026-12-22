import { useSyncExternalStore } from 'react';
import type { GameplayHudSource, GameStatusSource } from '../../app/gameStore';
import type { GameplayHud } from '../../game/GameplayHud';
import type { GameStatus } from '../../game/GameStatus';

export function useGameStatus(source: GameStatusSource): GameStatus {
  return useSyncExternalStore(source.subscribe, source.getSnapshot);
}

export function useGameplayHud(source: GameplayHudSource): GameplayHud {
  return useSyncExternalStore(source.subscribe, source.getSnapshot);
}
