import { LAYERS, type LayerId } from './marker';
import type { MapView } from './view';

const KEY = 'choc-cho.map';

/** How the map was left, so that whoever comes back from another room finds it like that. */
export interface MapMemory {
  readonly view: MapView | null;
  readonly hidden: readonly LayerId[];
}

const NEW: MapMemory = { view: null, hidden: [] };

const isNumber = (value: unknown): value is number =>
  typeof value === 'number' && Number.isFinite(value);

function readView(value: unknown): MapView | null {
  if (typeof value !== 'object' || value === null) return null;
  const { x, y, scale } = value as Partial<Record<keyof MapView, unknown>>;
  return isNumber(x) && isNumber(y) && isNumber(scale) && scale > 0 ? { x, y, scale } : null;
}

export function readMemory(text: string | null): MapMemory {
  if (text === null) return NEW;
  try {
    const stored: unknown = JSON.parse(text);
    if (typeof stored !== 'object' || stored === null) return NEW;
    const { view, hidden } = stored as Partial<Record<keyof MapMemory, unknown>>;
    return {
      view: readView(view),
      hidden: Array.isArray(hidden)
        ? LAYERS.map(({ id }) => id).filter((id) => hidden.includes(id))
        : [],
    };
  } catch {
    return NEW;
  }
}

export function recall(): MapMemory {
  try {
    return readMemory(window.sessionStorage.getItem(KEY));
  } catch {
    return NEW;
  }
}

export function remember(memory: MapMemory): void {
  try {
    window.sessionStorage.setItem(KEY, JSON.stringify(memory));
  } catch {
    // The browser keeps nothing: the map begins anew each time.
  }
}
