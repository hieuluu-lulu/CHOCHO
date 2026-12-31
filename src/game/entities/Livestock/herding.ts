import { MathUtils } from 'three';
import type { Spot } from '../../navigation/Spot';
import { yawTowards, type Visitor } from '../Fauna/AnimalBody';
import type { MutableSpot } from './BarnGround';
import type { BarnScene } from './BarnScene';
import type { Critter, Stance } from './Critter';
import type { Den } from './Den';

/** They run so far from whoever comes at them. */
const DASH = 1.5;
/** Whoever has a pole moves them from here; and this near to their den they go in by themselves. */
const DRIVEN = { from: 2.9, hurry: 1.5, pace: 0.95, slips: 1.35 } as const;
/** Driven in, they stay in for so long, although it is day. */
export const KEPT = 45;
/** Ways to get out of the way, against the one that is liked best. */
const DODGES = [0, 0.6, -0.6, 1.2, -1.2] as const;
/** From somebody who is faster it does not run straight away, but to one side. */
const ASIDE = [1.2, -1.2, 0.6, -0.6, 0] as const;

/** Cornered, they come out past somebody's legs at one of these angles, so far, in so long. */
const SLIPS = { angles: [1.8, 2.05, 2.36, 2.6], far: [1.5, 1], lasts: 0.9 } as const;

const corner: MutableSpot = { x: 0, z: 0 };

/** Away from whoever comes at it, or to the side, or else past them. Returns whether there is room. */
export function flee(critter: Critter, visitor: Visitor, scene: BarnScene): boolean {
  const { x, z } = visitor;
  const { ground } = scene;
  const { body, goer, gait, slot } = critter;
  const angle = Math.atan2(body.z - z, body.x - x);
  const [turns, side] = [visitor.speed > gait.run ? ASIDE : DODGES, slot % 2 ? 1 : -1];
  for (const share of [1, 0.5])
    for (const turn of turns) {
      const dodge = turn * side;
      const toX = body.x + Math.cos(angle + dodge) * DASH * share;
      const toZ = body.z + Math.sin(angle + dodge) * DASH * share;
      if (!ground.open(goer, body.x, body.z, toX, toZ)) continue;
      critter.head('dashes', toX, toZ, 1.4);
      return true;
    }
  return slipPast(critter, visitor, scene);
}

/** With nowhere left to go it bursts out past whoever has cornered it, on the side with more room. */
function slipPast(critter: Critter, { x, z }: Spot, { ground }: BarnScene): boolean {
  const { body, goer } = critter;
  const over = goer === 'duck' ? 'splash' : goer;
  const angle = Math.atan2(body.z - z, body.x - x);
  let best = 0;
  for (const far of SLIPS.far) {
    for (const turn of SLIPS.angles)
      for (const side of [1, -1]) {
        const [cos, sin] = [Math.cos(angle + turn * side), Math.sin(angle + turn * side)];
        // How far to the side of the legs that would lead.
        const room = Math.abs((x - body.x) * sin - (z - body.z) * cos);
        const [toX, toZ] = [body.x + cos * far, body.z + sin * far];
        if (room <= best || !ground.fits(goer, toX, toZ)) continue;
        if (!ground.open(over, body.x, body.z, toX, toZ)) continue;
        best = room;
        [corner.x, corner.z] = [toX, toZ];
      }
    if (best > 0) break;
  }
  if (best === 0) return false;
  critter.head('dashes', corner.x, corner.z, SLIPS.lasts);
  critter.slips = SLIPS.lasts;
  return true;
}

/**
 * Somebody with a pole walks behind them: they go on before it, rather towards their den than
 * anywhere else, and rather together. Returns whether this one minds.
 */
export function drive(
  critter: Critter,
  { x, z }: Spot,
  flock: readonly Critter[],
  den: Den,
  scene: BarnScene,
  stance: Stance,
): boolean {
  const { body, gait } = critter;
  const { hatch } = den;
  const toDen = critter.distanceTo(hatch);
  const away = body.distanceTo(x, z);
  // Once they stand before it they know what to do.
  if (toDen < DRIVEN.slips && away < DRIVEN.from * 1.6) {
    critter.kept = KEPT;
    critter.head('homes', hatch.x, hatch.z, Infinity);
    return true;
  }
  if (away > DRIVEN.from) return false;
  const press = 1 - MathUtils.smoothstep(away, 0.6, DRIVEN.from);
  let [dx, dz] = [(body.x - x) / Math.max(away, 0.1), (body.z - z) / Math.max(away, 0.1)];
  // The way home, as one of them knows it; and the others.
  scene.ground.aim(critter.goer, body, hatch, corner);
  const [homeX, homeZ] = [corner.x - body.x, corner.z - body.z];
  const far = Math.max(Math.hypot(homeX, homeZ), 0.1);
  dx += (homeX / far) * 1.15;
  dz += (homeZ / far) * 1.15;
  for (const other of flock)
    if (other !== critter && other.along <= 0) {
      dx += (other.body.x - body.x) * 0.12;
      dz += (other.body.z - body.z) * 0.12;
    }
  const speed = gait.walk * (DRIVEN.pace + press * DRIVEN.hurry);
  critter.begin('goes', 0.2);
  critter.track(body.x, body.z);
  critter.stride(scene.dt, scene.ground, yawTowards(dx, dz), speed);
  stance.look = Math.sin(critter.clock * 5) * 0.5;
  return true;
}
