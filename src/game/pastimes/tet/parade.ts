import { TET_CONFIG } from '../../../data/tet';
import type { TetPlaces } from './TetPlaces';

export type ParadeRoute = TetPlaces['parade'];

/** A spot on the way of the parade, and which way one goes there. */
export interface ParadeSpot {
  x: number;
  z: number;
  yaw: number;
}

const { pace, dance, lane } = TET_CONFIG.lion;
const BEND = Math.PI * lane;

const straight = ({ west, east }: ParadeRoute): number => east - west;
/** Once there and back again, in meters. */
export const lapOf = (route: ParadeRoute): number => 2 * (straight(route) + BEND);
/** And how long that takes, with all the dances. */
export const lapTime = (route: ParadeRoute): number =>
  lapOf(route) / pace + 2 * route.stops.length * dance;

/**
 * Where one is who has gone so many meters: along the southern side of the road to its eastern
 * end, round there, back along the northern side, and round again.
 */
export function spotAlong(route: ParadeRoute, meters: number, out: ParadeSpot): ParadeSpot {
  const { west, east, z } = route;
  const length = straight(route);
  const lap = lapOf(route);
  const at = ((meters % lap) + lap) % lap;
  const back = at >= length + BEND;
  const on = back ? at - length - BEND : at;
  const side = back ? -1 : 1;
  // How far round the bend at the end of this side; 0 on the straight.
  const round = Math.max(on - length, 0) / lane;
  const along = Math.min(on, length) + Math.sin(round) * lane;
  out.x = back ? east - along : west + along;
  out.z = z + side * Math.cos(round) * lane;
  out.yaw = -side * (Math.PI / 2) + round;
  return out;
}

/** Where the lion dances, in meters along its way: at every stop there, and again on the way back. */
export function dancesOf(route: ParadeRoute): readonly number[] {
  const { west, east, stops } = route;
  const there = stops.map((x) => x - west);
  const back = stops.map((x) => straight(route) + BEND + east - x);
  return [...there, ...back].sort((a, b) => a - b);
}

/** How far the parade has come after so many seconds, and for how long it has danced there. */
export interface ParadeTime {
  meters: number;
  /** Seconds since the dance began; null on the way. */
  dance: number | null;
}

export function paradeAt(route: ParadeRoute, seconds: number, out: ParadeTime): ParadeTime {
  const time = lapTime(route);
  let left = ((seconds % time) + time) % time;
  let from = 0;
  out.dance = null;
  for (const stop of dancesOf(route)) {
    const walk = (stop - from) / pace;
    if (left < walk) break;
    left -= walk;
    from = stop;
    if (left < dance) {
      [out.meters, out.dance] = [stop, left];
      return out;
    }
    left -= dance;
  }
  out.meters = from + left * pace;
  return out;
}
