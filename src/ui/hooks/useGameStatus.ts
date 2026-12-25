import { useSyncExternalStore } from 'react';
import type {
  CompanySource,
  CompassSource,
  GameplayHudSource,
  GameStatusSource,
  NameSource,
  ProgressSource,
  QualitySource,
  SettingsSource,
} from '../../app/gameStore';
import type { GameSettings, QualityLevel } from '../../data/settings';
import type { CompassView } from '../../game/CompassView';
import type { GameplayHud } from '../../game/GameplayHud';
import type { GameStatus } from '../../game/GameStatus';
import type { ProgressView } from '../../game/ProgressView';
import type { CompanyView } from '../../net/CompanyView';

export function useGameStatus(source: GameStatusSource): GameStatus {
  return useSyncExternalStore(source.subscribe, source.getSnapshot);
}

export function useGameplayHud(source: GameplayHudSource): GameplayHud {
  return useSyncExternalStore(source.subscribe, source.getSnapshot);
}

export function useProgress(source: ProgressSource): ProgressView {
  return useSyncExternalStore(source.subscribe, source.getSnapshot);
}

export function useSettings(source: SettingsSource): GameSettings {
  return useSyncExternalStore(source.subscribe, source.getSnapshot);
}

export function useName(source: NameSource): string {
  return useSyncExternalStore(source.subscribe, source.getSnapshot);
}

export function useQuality(source: QualitySource): QualityLevel {
  return useSyncExternalStore(source.subscribe, source.getSnapshot);
}

export function useCompany(source: CompanySource): CompanyView {
  return useSyncExternalStore(source.subscribe, source.getSnapshot);
}

export function useCompass(source: CompassSource): CompassView {
  return useSyncExternalStore(source.subscribe, source.getSnapshot);
}
