import { useEffect, useState } from 'react';
import { loadKit } from '../stage/kit';
import type { Country } from './Country';

/** For so long the country is kept after the map was left, since most people come back. */
const LINGER = 90_000;

interface Kept {
  readonly country: Promise<Country>;
  /** How much of the overview there is, and who wants to know. */
  share: number;
  readonly listeners: Set<() => void>;
  leaving: ReturnType<typeof setTimeout> | null;
}

let kept: Kept | null = null;

async function build(own: () => Kept | null): Promise<Country> {
  const [{ textures }, { Country: Built }] = await Promise.all([
    loadKit(),
    import('./Country'),
    // The map shows its signs before the page stands still for as long as the building takes.
    new Promise((resolve) => setTimeout(resolve, 120)),
  ]);
  const country = new Built(textures);
  void country.survey((share) => {
    const here = own();
    if (!here) return;
    here.share = share;
    for (const listener of here.listeners) listener();
  });
  return country;
}

function enter(): Kept {
  if (kept?.leaving) clearTimeout(kept.leaving);
  if (kept) {
    kept.leaving = null;
    return kept;
  }
  const mine: Kept = {
    country: build(() => mine),
    ...{ share: 0, listeners: new Set<() => void>(), leaving: null },
  };
  kept = mine;
  return mine;
}

function leave(mine: Kept): void {
  if (mine.listeners.size > 0 || mine.leaving) return;
  mine.leaving = setTimeout(() => {
    if (kept === mine) kept = null;
    mine.country.then(
      (country) => {
        country.dispose();
      },
      () => undefined,
    );
  }, LINGER);
}

interface Ground {
  /** Null until it is built, and for good where the browser cannot draw it. */
  readonly country: Country | null;
  /** How much of the overview is drawn, up to 1. */
  readonly share: number;
  readonly failed: boolean;
}

/** The country to put under the map: built once, and taken down some time after one has left. */
export function useCountry(): Ground {
  const [ground, setGround] = useState<Ground>({ country: null, share: 0, failed: false });
  useEffect(() => {
    let here = true;
    const mine = enter();
    const listener = (): void => {
      setGround((last) => ({ ...last, share: mine.share }));
    };
    mine.listeners.add(listener);
    mine.country.then(
      (country) => {
        if (here) setGround({ country, share: mine.share, failed: false });
      },
      () => {
        if (kept === mine) kept = null;
        if (here) setGround({ country: null, share: 0, failed: true });
      },
    );
    return () => {
      here = false;
      mine.listeners.delete(listener);
      leave(mine);
    };
  }, []);
  return ground;
}
