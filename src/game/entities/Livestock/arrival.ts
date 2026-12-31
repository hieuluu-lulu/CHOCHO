import { MathUtils } from 'three';
import { yawTowards, type AnimalCall } from '../Fauna/AnimalBody';
import type { BarnScene } from './BarnScene';
import type { Critter, Stance } from './Critter';

/** It has come in a cage, and gets out as soon as those before it have. */
export function arrive(
  critter: Critter,
  { dt, ground, call }: BarnScene,
  stance: Stance,
  voice: AnimalCall,
): void {
  const { body, gait } = critter;
  if (critter.delay > 0) {
    critter.delay -= dt;
    stance.look = Math.sin(critter.clock * 3) * 0.7;
    critter.done = 0;
    if (critter.delay <= 0) call(voice, body);
    return;
  }
  // One hop over the rim, wings out, and a look at where it is.
  const hop = MathUtils.clamp(critter.done / 0.42, 0, 1);
  const { goal } = critter;
  if (hop < 1) {
    const from = { x: body.x, z: body.z };
    const share = Math.min(dt / Math.max(0.42 - critter.done + dt, dt), 1);
    body.x = MathUtils.lerp(from.x, goal.x, share);
    body.z = MathUtils.lerp(from.z, goal.z, share);
    body.turn(yawTowards(goal.x - from.x, goal.z - from.z), gait.turn * 2 * dt);
    body.y = ground.heightAt(body.x, body.z) + Math.sin(hop * Math.PI) * 0.16;
    stance.wings = 1;
    return;
  }
  critter.begin('shakes', 1.1);
}
