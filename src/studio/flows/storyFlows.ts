import { STORY_CHAPTERS, type StoryChapter } from '../../data/story';
import { stringsOf } from '../../ui/strings';
import { points } from '../map/marker';
import {
  chain,
  placesOf,
  reward,
  rule,
  task,
  type Flow,
  type FlowEdge,
  type FlowNode,
} from './flow';
import { missionOf, missionParts, needsOf, outfitNode, titleOf } from './missionNodes';

const { chapters } = stringsOf('vi').story;
const CHAPTERS: readonly StoryChapter[] = STORY_CHAPTERS;
const textOf = ({ id }: StoryChapter): { readonly title: string; readonly summary: string } =>
  chapters[id as keyof typeof chapters];

/** "Chương 2" of "Chương 2 — Ngõ này thông ngõ kia". */
const short = (chapter: StoryChapter): string => textOf(chapter).title.split(' — ')[0] ?? '';
const rest = (chapter: StoryChapter): string => textOf(chapter).title.split(' — ')[1] ?? '';
/** Where a chapter begins: the first of its steps that has a place. */
function beginningOf({ missionIds }: StoryChapter): { readonly place?: string } {
  const [first] = missionIds.flatMap((id) => missionParts(id).nodes).flatMap(placesOf);
  return first === undefined ? {} : { place: first };
}
const paid = ({ missionIds }: StoryChapter): number =>
  missionIds.reduce((sum, id) => sum + missionOf(id).reward, 0);

/** All of it at one glance, a box for each chapter. */
const WHOLE: Flow = {
  id: 'story',
  group: 'story',
  title: 'Toàn bộ câu chuyện',
  about:
    'Phần 1 “Mùa hè náo loạn”, qua một đêm thì mở phần 2 “Chiếc hộp bốn mươi năm”. Bấm từng chương ở danh sách bên trái để xem chi tiết.',
  nodes: [
    ...CHAPTERS.map((chapter) =>
      task(chapter.id, `${short(chapter)}: ${rest(chapter)}`, {
        note: `${String(chapter.missionIds.length)} nhiệm vụ, +${points(paid(chapter))}`,
        ...beginningOf(chapter),
        facts: [
          ['Tóm tắt', textOf(chapter).summary],
          ['Nhiệm vụ', chapter.missionIds.map(titleOf).join(', ')],
        ],
      }),
    ),
    rule('night', 'Ngủ qua một đêm', { place: 'home-bed', pastimes: ['sleep'] }),
    reward('free', 'Dạo chơi tự do', { note: 'làng vẫn mở cửa' }),
  ],
  edges: CHAPTERS.flatMap(({ id, unlocks }): readonly FlowEdge[] => {
    if (unlocks.length === 0) return chain(id, 'free');
    return unlocks.flatMap((next) =>
      id === 'epilogue' ? chain(id, 'night', next) : chain(id, next),
    );
  }),
};

function flowOf(chapter: StoryChapter, index: number): Flow {
  const own: readonly string[] = chapter.missionIds;
  const parts = new Map(chapter.missionIds.map((id) => [id as string, missionParts(id)]));
  const before = CHAPTERS[index - 1];
  const nodes: FlowNode[] = [...parts.values()].flatMap((part) => part.nodes);
  const edges: FlowEdge[] = [];
  for (const id of chapter.missionIds) {
    const part = parts.get(id);
    edges.push(...(part?.steps ?? []).map((step) => ({ from: id, to: step })));
    const needs = needsOf(missionOf(id)).filter((need) => own.includes(need));
    if (needs.length === 0 && before) edges.push({ from: 'before', to: id });
    for (const need of needs)
      edges.push(...(parts.get(need)?.ends ?? []).map((from) => ({ from, to: id })));
  }
  if (before) nodes.push(rule('before', `Xong ${short(before)}`));
  // Whatever nobody waits for is what the chapter ends with.
  const waited = new Set(edges.map(({ from }) => from));
  const last = nodes.filter(({ id }) => !waited.has(id)).map(({ id }) => id);
  const next = CHAPTERS.filter(({ id }) => chapter.unlocks.includes(id));
  nodes.push(
    reward('end', next[0] ? `Mở ${short(next[0])}` : 'Hết truyện, chơi tự do', {
      note: `tổng cộng +${points(paid(chapter))}`,
    }),
  );
  edges.push(...last.map((from) => ({ from, to: 'end' })));
  for (const id of chapter.missionIds) {
    const outfit = outfitNode(id);
    if (!outfit) continue;
    nodes.push(outfit);
    edges.push(...(parts.get(id)?.ends ?? []).map((from) => ({ from, to: outfit.id })));
  }
  return {
    id: chapter.id,
    group: 'story',
    title: textOf(chapter).title,
    about: textOf(chapter).summary,
    nodes,
    edges,
  };
}

export const STORY_FLOWS: readonly Flow[] = [WHOLE, ...CHAPTERS.map(flowOf)];
