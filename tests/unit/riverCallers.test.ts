import { expect, it } from 'vitest';
import { LANDINGS, RIVER_CONFIG, type Landing } from '../../src/data/river';
import { hullsApart } from '../../src/game/river/hulls';
import { createRandom } from '../../src/utils/createRandom';
import { berthOf, DT, playRiver } from './riverPlay';

const { hull } = RIVER_CONFIG;

// Each quarter of an hour begins with other callers: they do not depend on each other.
it.each([3, 11, 23])(
  'boats that are called about all the time touch nobody, and nobody is stuck (%i)',
  (seed) => {
    const { ferry, traffic, step } = playRiver({ withFerry: true });
    if (!ferry) throw new Error('No ferry');
    const { boats } = traffic;
    const random = createRandom(seed);
    const liner = { x: 0, z: 0, yaw: 0, half: hull.ferry };
    let [closest, toFerry, longest, answered] = [Infinity, Infinity, 0, 0];
    let what = '';
    let call: { landing: Landing; since: number } | null = null;
    const quiet = boats.map(() => ({ gone: 0, since: 0 }));
    for (let time = 0; time < 900; time += DT) {
      if (!call && random() < 0.002) {
        const landing = LANDINGS[Math.floor(random() * LANDINGS.length)] ?? 'village';
        call = { landing, since: time };
      }
      if (call) {
        traffic.call(call.landing, berthOf(call.landing).ashore);
        const boat = traffic.lyingAt(call.landing);
        longest = Math.max(longest, time - call.since);
        if (boat) {
          // Most of those who have called get in as well.
          boat.boarded = random() < 0.8;
          answered += 1;
          call = null;
        }
      }
      const before = boats.map(({ moored }) => moored);
      step();
      boats.forEach((boat, index) => {
        if (boat.boarded && boat.moored && before[index] === false) boat.boarded = false;
      });
      if (Math.round(time / DT) % 12 !== 0) continue;
      [liner.x, liner.z, liner.yaw] = [ferry.position.x, ferry.position.z, ferry.headingAt(1)];
      const hulls = boats.map(({ x, z, yaw }) => ({ x, z, yaw, half: hull.boat }));
      hulls.forEach((mine, index) => {
        const boat = boats[index];
        const rest = quiet[index];
        if (boat && rest && Math.abs(boat.gone - rest.gone) > 1)
          [rest.gone, rest.since] = [boat.gone, time];
        if (rest && time - rest.since > 100)
          throw new Error(`${boat?.plan.route ?? ''} is stuck at ${JSON.stringify(mine)}`);
        toFerry = Math.min(toFerry, hullsApart(mine, liner));
        for (const other of hulls.slice(index + 1)) {
          const apart = hullsApart(mine, other);
          if (apart >= closest) continue;
          closest = apart;
          what = `${time.toFixed(0)} ${JSON.stringify(mine)} ${JSON.stringify(other)}`;
        }
      });
    }
    expect(closest, what).toBeGreaterThan(1.56);
    expect(toFerry).toBeGreaterThan(1.73);
    expect(answered).toBeGreaterThan(12);
    expect(longest).toBeLessThan(90);
  },
  30000,
);
