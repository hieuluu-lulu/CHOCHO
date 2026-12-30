import { RACE_COLORS } from '../../../data/race';
import { PALETTE } from '../../../data/palette';
import { addFestivalFlag } from '../kit/festival';
import {
  addLanePole,
  addPennantLine,
  addRaft,
  addRaftEdge,
  addTurningPost,
} from '../kit/raceCourse';
import type { WorldBuilder } from '../WorldBuilder';
import { MEADOW } from './layout';
import { RACE_GROUND, RACE_PIER, RACE_POLES } from './raceGround';

/** Festival flags beside the way onto the raft: that is where the boats are. */
const FLAGS = [
  { x: -78.9, z: -32.9 },
  { x: -78.9, z: -36.9 },
] as const;
const PENNANTS = { height: 4.1, colors: ['#D8382E', '#F2C14E', '#2F7FC1', '#F8F5EC', '#3F8F6B'] };

/** So far beyond the culms of a quay one is held back. */
const OVER = 0.12;

/** Đường đua: the raft with a quay for each boat, the poles between the lanes, and the posts. */
export function buildRacecourse(world: WorldBuilder): void {
  addPier(world);
  const [near, middle, far] = RACE_POLES.rows;
  for (let z: number = RACE_POLES.from; z >= RACE_POLES.to; z -= RACE_POLES.every) {
    addLanePole(world, { x: near, z, color: RACE_COLORS[0].cloth });
    addLanePole(world, { x: middle, z, color: PALETTE.gold });
    addLanePole(world, { x: far, z, color: RACE_COLORS[1].cloth });
  }
  for (const side of [0, 1] as const)
    addTurningPost(world, { ...RACE_GROUND.lanes[side].post, color: RACE_COLORS[side].cloth });
  const line = RACE_GROUND.line;
  addPennantLine(
    world,
    [
      [near, line],
      [middle, line],
      [far, line],
    ],
    PENNANTS.height,
    PENNANTS.colors,
  );
  for (const at of FLAGS) addFestivalFlag(world, at);
}

function addPier(world: WorldBuilder): void {
  const { z, width, end, quay, height } = RACE_PIER;
  const [bank, half] = [MEADOW.west + 0.12, width / 2];
  const [south, north] = [z + half, z - half];
  addRaft(world, { x: (bank + end) / 2, z, sizeX: bank - end, sizeZ: width }, height);
  addRaftEdge(world, [bank, south], [end, south]);
  addRaftEdge(world, [end, south], [end, north]);
  // Along the far side the quays lead on.
  let from = bank;
  for (const side of [0, 1] as const) {
    const { x } = RACE_GROUND.lanes[side].quay;
    // One may stand with half a foot over its edge: there is not much room to pass a boat.
    const [right, left] = [x + quay.width / 2 + OVER, x - quay.width / 2 - OVER];
    addRaft(
      world,
      { x, z: (north + quay.end) / 2, sizeX: quay.width, sizeZ: north - quay.end },
      height,
    );
    addRaftEdge(world, [from, north], [right, north]);
    addRaftEdge(world, [right, north], [right, quay.end]);
    addRaftEdge(world, [right, quay.end], [left, quay.end]);
    addRaftEdge(world, [left, quay.end], [left, north]);
    from = left;
  }
  addRaftEdge(world, [from, north], [end, north]);
}
