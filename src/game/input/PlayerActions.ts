import type { EmoteId } from '../../data/emotes';

/** Device-independent input for one simulation step. */
export interface PlayerActions {
  /** Strafe, right is positive. `(moveX, moveY)` never exceeds unit length. */
  readonly moveX: number;
  /** Forward is positive. */
  readonly moveY: number;
  /** Camera turn since the last step in radians, right is positive. */
  readonly lookX: number;
  /** Camera tilt since the last step in radians, down is positive. */
  readonly lookY: number;
  readonly sprint: boolean;
  readonly jumpPressed: boolean;
  readonly interactPressed: boolean;
  readonly throwPressed: boolean;
  /** Skips what somebody is saying. */
  readonly skipPressed: boolean;
  readonly resetPressed: boolean;
  readonly pausePressed: boolean;
  /** Takes the camera out, or puts it away. */
  readonly photoPressed: boolean;
  /** What the player wants to show off; null for nothing. */
  readonly emote: EmoteId | null;
}
