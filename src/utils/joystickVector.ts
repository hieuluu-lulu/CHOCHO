export interface StickVector {
  readonly x: number;
  readonly y: number;
}

const CENTER: StickVector = { x: 0, y: 0 };

/**
 * Converts a drag offset in pixels (screen axes, y down) into a deflection inside the unit circle
 * with y pointing up. Travel inside the dead zone is ignored and the rest rescaled, so the output
 * starts at zero instead of jumping.
 */
export function joystickVector(
  offsetX: number,
  offsetY: number,
  radius: number,
  deadZone: number,
): StickVector {
  const length = Math.hypot(offsetX, offsetY);
  const travel = Math.min(length / radius, 1);
  if (travel <= deadZone) return CENTER;
  const scale = (travel - deadZone) / (1 - deadZone) / length;
  return { x: offsetX * scale, y: -offsetY * scale };
}
