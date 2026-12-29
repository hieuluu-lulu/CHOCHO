import { Group } from 'three';
import { PALETTE } from '../../data/palette';
import { addDeckchair } from '../../game/world/kit/beachThings';
import { turned } from '../../game/world/kit/shapes';
import { STOOL_HEIGHT } from '../../game/world/kit/streetLife';
import { WorldBuilder } from '../../game/world/WorldBuilder';
import type { Kit } from './kit';
import { disposeShapes, type StudioModel } from './model';

/** What there is to sit on: a plastic stool, a low wall, the edge of a day bed, a deckchair. */
const SEATS = {
  stool: { lift: STOOL_HEIGHT },
  wall: { lift: 0.5 },
  bed: { lift: 0 },
  // Villagers are as high over the ground as their seat is without being lifted.
  'folk-stool': { lift: 0 },
  deckchair: { lift: 0 },
} as const;
export type SeatId = keyof typeof SEATS;

function build(world: WorldBuilder, seat: SeatId): void {
  if (seat === 'deckchair') {
    addDeckchair(world, { color: '#3E8FC4' });
    return;
  }
  world.place({}, (prop) => {
    if (seat === 'wall') prop.box(PALETTE.wallWhite, 1.1, SEATS.wall.lift, 0.36, { z: 0.1 });
    else if (seat === 'bed') prop.box(PALETTE.wood, 1.6, 0.42, 0.8, { z: 0.62 });
    else {
      const height = seat === 'stool' ? STOOL_HEIGHT : 0.3;
      const shape = turned(
        [
          [0.17, 0],
          [0.13, height],
          [0, height],
        ],
        12,
      );
      prop.shape(shape, PALETTE.plasticRed);
    }
  });
}

/** Whoever sits, on what they sit on. */
export function seated({ materials }: Kit, model: StudioModel, seat: SeatId): StudioModel {
  const world = new WorldBuilder();
  build(world, seat);
  const thing = world.build('seat', materials);
  const object = new Group();
  object.add(thing, model.object);
  model.object.position.y = SEATS[seat].lift;
  return {
    object,
    step(dt) {
      model.step?.(dt);
    },
    dispose() {
      disposeShapes(thing);
      model.dispose();
    },
  };
}
