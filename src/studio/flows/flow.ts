import type { MissionId } from '../../data/missions';
import type { PastimeId } from '../../data/pastimes';
import type { Fact } from '../map/marker';

/** What a box of a flow stands for; each has a shape, a sign and a colour of its own. */
export const NODE_KINDS = [
  { id: 'place', name: 'Nơi' },
  { id: 'task', name: 'Việc làm' },
  { id: 'thing', name: 'Vật phẩm' },
  { id: 'reward', name: 'Thưởng' },
  { id: 'rule', name: 'Điều kiện' },
] as const;
export type NodeKind = (typeof NODE_KINDS)[number]['id'];

/** What the flows are sorted by, in the order of their list. */
export const FLOW_GROUPS = [
  { id: 'story', name: 'Cốt truyện' },
  { id: 'missions', name: 'Nhiệm vụ phụ' },
  { id: 'jobs', name: 'Việc làm và tiền' },
  { id: 'items', name: 'Vật phẩm' },
  { id: 'games', name: 'Trò chơi' },
  { id: 'life', name: 'Đời sống trong xóm' },
] as const;
export type FlowGroup = (typeof FLOW_GROUPS)[number]['id'];

export interface FlowNode {
  /** Without a full stop: reviews go by `<flow>.<node>`. */
  readonly id: string;
  readonly kind: NodeKind;
  readonly name: string;
  /** A few words below the name: what it pays, or how long it takes. */
  readonly note?: string;
  /** The marker of the map where it is. */
  readonly place?: string;
  /** Other places where it can be done just as well. */
  readonly also?: readonly string[];
  readonly facts?: readonly Fact[];
  /** What of the game it is. */
  readonly mission?: MissionId;
  readonly pastimes?: readonly PastimeId[];
}

export interface FlowEdge {
  readonly from: string;
  readonly to: string;
  readonly label?: string;
}

export interface Flow {
  readonly id: string;
  readonly group: FlowGroup;
  readonly title: string;
  /** What it is about, in one or two sentences. */
  readonly about: string;
  readonly nodes: readonly FlowNode[];
  readonly edges: readonly FlowEdge[];
}

type NodeRest = Omit<FlowNode, 'id' | 'kind' | 'name'>;
type Make = (id: string, name: string, rest?: NodeRest) => FlowNode;
const maker =
  (kind: NodeKind): Make =>
  (id, name, rest = {}) => ({ id, kind, name, ...rest });

export const place = maker('place');
export const task = maker('task');
export const thing = maker('thing');
export const reward = maker('reward');
export const rule = maker('rule');

/** One after the other: `chain('a', 'b', 'c')` leads from a to b, and from b to c. */
export function chain(...ids: readonly string[]): readonly FlowEdge[] {
  return ids.slice(1).map((to, index) => ({ from: ids[index] ?? to, to }));
}

/** From one to each of several. */
export const fan = (from: string, ...to: readonly string[]): readonly FlowEdge[] =>
  to.map((each) => ({ from, to: each }));

/** From each of several to one. */
export const join = (to: string, ...from: readonly string[]): readonly FlowEdge[] =>
  from.map((each) => ({ from: each, to }));

export const when = (from: string, label: string, to: string): FlowEdge => ({ from, to, label });

/** Everywhere on the map where a box is. */
export const placesOf = ({ place: first, also = [] }: FlowNode): readonly string[] =>
  first === undefined ? [] : [first, ...also];

/** What a review of a box, or of the whole flow, goes by. */
export const itemOf = (flow: Flow, node?: FlowNode): string =>
  node ? `${flow.id}.${node.id}` : flow.id;

export function readItem(item: string): { readonly flow: string; readonly node: string | null } {
  const at = item.indexOf('.');
  return at < 0
    ? { flow: item, node: null }
    : { flow: item.slice(0, at), node: item.slice(at + 1) };
}
