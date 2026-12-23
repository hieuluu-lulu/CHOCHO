import type { WorldBuilder } from '../WorldBuilder';
import { COUNTRY_LANDSCAPE } from './fields';

/** Gives what `build` places the height of the land at a spot; the spot stays where it is. */
export function onLand(
  world: WorldBuilder,
  { x, z }: { readonly x: number; readonly z: number },
  build: () => void,
): void {
  world.within({ y: COUNTRY_LANDSCAPE.heightAt(x, z) }, build);
}
