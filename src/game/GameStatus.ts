/** The only contract between the game and the UI: what the player should currently be told. */
export type GameFailure =
  | { readonly kind: 'webgl-unavailable' }
  | { readonly kind: 'asset'; readonly path: string }
  | { readonly kind: 'unexpected'; readonly message: string };

export type GameStatus =
  | { readonly phase: 'booting' }
  /** `progress` is what the loading bar shows, from 0 to 1. */
  | { readonly phase: 'loading'; readonly progress: number }
  | { readonly phase: 'running' }
  /** The tab was hidden; the player has to resume explicitly. */
  | { readonly phase: 'paused' }
  /** The GPU context was lost; the browser is expected to restore it. */
  | { readonly phase: 'recovering' }
  | { readonly phase: 'error'; readonly failure: GameFailure };
