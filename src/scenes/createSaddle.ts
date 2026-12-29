import type { Saddle } from '../game/pastimes/bikes/BikeRace';
import type { RideSystem } from '../game/systems/RideSystem';

/**
 * The bicycle that the player came on, for a race on it: brought to where it is needed, and put away again.
 * `prepare` is for whoever sits behind somebody else, or on something; `look` turns the camera.
 */
export function createSaddle(
  ride: RideSystem,
  prepare: () => void,
  look: (yaw: number) => void,
): Saddle {
  return {
    get mount() {
      return ride.ridden;
    },
    lend(place) {
      prepare();
      ride.lend(place);
      look(place.yaw);
    },
    park(place) {
      prepare();
      ride.dismount();
      ride.latest?.standAt(place);
    },
    look,
  };
}
