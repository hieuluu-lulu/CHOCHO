import { useSyncExternalStore } from 'react';
import type { GameplayHudSource, GameStatusSource, ProgressSource } from '../../app/gameStore';
import type { GameplayHud } from '../../game/GameplayHud';
import type { GameStatus } from '../../game/GameStatus';
import type { ProgressView } from '../../game/ProgressView';

export function useGameStatus(source: GameStatusSource): GameStatus {
  return useSyncExternalStore(source.subscribe, source.getSnapshot);
}

export function useGameplayHud(source: GameplayHudSource): GameplayHud {
  return useSyncExternalStore(source.subscribe, source.getSnapshot);
}

export function useProgress(source: ProgressSource): ProgressView {
  return useSyncExternalStore(source.subscribe, source.getSnapshot);
}
