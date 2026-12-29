import type { PlayerActions } from '../../src/game/input/PlayerActions';

/** Neutral input with some values overridden. */
export function actionsWith(overrides: Partial<PlayerActions>): PlayerActions {
  return {
    moveX: 0,
    moveY: 0,
    lookX: 0,
    lookY: 0,
    sprint: false,
    jumpPressed: false,
    interactPressed: false,
    throwPressed: false,
    skipPressed: false,
    resetPressed: false,
    pausePressed: false,
    photoPressed: false,
    emote: null,
    ...overrides,
  };
}
