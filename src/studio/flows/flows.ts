import { FAIR_FLOWS } from './fairFlows';
import { placesOf, type Flow, type FlowNode } from './flow';
import { GAME_FLOWS } from './gameFlows';
import { ITEM_FLOWS } from './itemFlows';
import { JOB_FLOWS } from './jobFlows';
import { LIFE_FLOWS } from './lifeFlows';
import { MISSION_FLOWS } from './missionFlows';
import { STORY_FLOWS } from './storyFlows';

/** Every flow of the game, group after group. */
export const FLOWS: readonly Flow[] = [
  ...STORY_FLOWS,
  ...MISSION_FLOWS,
  ...JOB_FLOWS,
  ...ITEM_FLOWS,
  ...GAME_FLOWS,
  ...FAIR_FLOWS,
  ...LIFE_FLOWS,
];

export const flowOf = (id: string): Flow | undefined => FLOWS.find((flow) => flow.id === id);

/** The flows that lead past a marker of the map, each with the first box that does. */
export function flowsAt(
  marker: string,
): readonly { readonly flow: Flow; readonly node: FlowNode }[] {
  return FLOWS.flatMap((flow) => {
    const node = flow.nodes.find((each) => placesOf(each).includes(marker));
    return node ? [{ flow, node }] : [];
  });
}
