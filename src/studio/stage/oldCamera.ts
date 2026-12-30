import { Group, MathUtils } from 'three';
import { PHOTO_CONFIG } from '../../data/photo';
import { TripodParts, TripodView } from '../../game/entities/Photo/TripodView';
import { playerModel, type Performer } from './actors';
import type { Kit } from './kit';
import type { StudioModel } from './model';

/** The old camera of chụp hình chung on the stage: by itself, and in the hands of whoever has it. */

/** It looks at whoever stands in the middle of the stage, from as far away as their arms reach. */
const BEFORE = { x: 0, y: 0, z: -PHOTO_CONFIG.stand.reach, yaw: Math.PI, pitch: 0, view: 1 };
const ALONE = { ...BEFORE, z: 0 };
/** The lamp goes on and off so often in a second. */
const BLINKS = 1.5;
/** After it has been put up, or folded, it is looked at for so long. */
const REST = 1.2;

export function oldCamera(): StudioModel {
  const parts = new TripodParts();
  const view = new TripodView(parts);
  let time = 0;
  view.show(ALONE, 1, false, 0);
  return {
    object: view.object,
    step(dt) {
      time += dt;
      view.show(ALONE, 1, (time * BLINKS) % 1 < 0.5, 0);
    },
    dispose() {
      view.dispose();
      parts.dispose();
    },
  };
}

/** For how long somebody is busy with it, and then stands beside it. */
export const busyFor = (what: 'setup' | 'fold'): number =>
  (what === 'setup' ? PHOTO_CONFIG.setUp : PHOTO_CONFIG.fold) + REST;

/** Whoever puts it up, or folds it, again and again. */
export function withCamera(kit: Kit, who: string, what: 'setup' | 'fold'): StudioModel {
  const seconds = what === 'setup' ? PHOTO_CONFIG.setUp : PHOTO_CONFIG.fold;
  const lasts = busyFor(what);
  const person = playerModel(kit, who as Performer, {
    every: lasts,
    start: (animator) => {
      animator.startLabour(what, seconds);
    },
  });
  const parts = new TripodParts();
  const view = new TripodView(parts);
  const object = new Group();
  object.add(person.object, view.object);
  let time = 0;
  const show = (): void => {
    const done = MathUtils.clamp((time % lasts) / seconds, 0, 1);
    view.show(BEFORE, what === 'setup' ? done : 1 - done, false, 0);
  };
  show();
  return {
    object,
    step(dt) {
      person.step?.(dt);
      time += dt;
      show();
    },
    dispose() {
      person.dispose();
      view.dispose();
      parts.dispose();
    },
  };
}
