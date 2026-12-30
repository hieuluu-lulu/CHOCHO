/** A time in hundredths of a second, as one reads it on a board: 1:07,42. */
export function raceTime(hundredths: number): string {
  const whole = Math.floor(hundredths / 100);
  const [minutes, seconds] = [Math.floor(whole / 60), whole % 60];
  const rest = String(hundredths % 100).padStart(2, '0');
  return `${String(minutes)}:${String(seconds).padStart(2, '0')},${rest}`;
}

/** And in whole seconds, while it still runs. */
export function raceClock(seconds: number): string {
  return `${String(Math.floor(seconds / 60))}:${String(seconds % 60).padStart(2, '0')}`;
}
