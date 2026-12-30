import { MISSIONS, type MissionId } from '../../data/missions';
import { points } from '../map/marker';
import { chain, fan, join, reward, rule, type Flow, type FlowEdge, type FlowNode } from './flow';
import { missionOf, missionParts, needsOf, outfitNode, titleOf } from './missionNodes';

interface Theme {
  readonly id: string;
  readonly title: string;
  readonly about: string;
  readonly missions: readonly MissionId[];
}

const THEMES: readonly Theme[] = [
  {
    id: 'starting-out',
    title: 'Mới vào chơi',
    about: 'Làm quen nút bấm, xe đạp và dép; sau đó mới tới trò nghịch với chó.',
    missions: ['first-steps', 'bike-and-sandals', 'mischief'],
  },
  {
    id: 'exploring',
    title: 'Khám phá và kỷ vật',
    about: 'Đi cho biết hết làng, nhặt đủ kỷ vật rồi thành bạn thân của cả xóm.',
    missions: ['look-around', 'every-corner', 'keepsakes', 'collector', 'best-friend'],
  },
  {
    id: 'over-to-the-islet',
    title: 'Sang cồn ăn giỗ',
    about: 'Qua sông bằng đò, mang quà tới nhà bác Sáu rồi ngồi vào mâm.',
    missions: ['over-the-river', 'family-feast'],
  },
  {
    id: 'country-day',
    title: 'Một ngày ở quê, một ngày ở biển',
    about: 'Những trò thong thả: làm theo thứ tự nào cũng được.',
    missions: ['village-day', 'beach-day', 'pagoda-visit'],
  },
  {
    id: 'earning',
    title: 'Kiếm tiền mua quà',
    about: 'Thử mỗi việc một lần cho biết. Tiền công xem ở nhóm “Việc làm và tiền”.',
    missions: ['village-jobs'],
  },
  {
    id: 'with-children',
    title: 'Chơi với tụi nhỏ',
    about: 'Mỗi trò chơi thử một ván là xong nhiệm vụ. Bạn trong phòng chơi chung được.',
    missions: [
      ...(['football', 'hide-and-seek', 'garden-raid', 'tug-of-war'] as const),
      ...(['boat-race', 'bike-race', 'group-photo'] as const),
    ],
  },
  {
    id: 'village-fair',
    title: 'Đêm hội',
    about: 'Cách một tối có hội ở bãi cạnh sân đình. Chơi thử một ván, làm thử một cây đèn.',
    missions: ['bai-choi', 'lantern-parade'],
  },
  {
    id: 'with-dogs',
    title: 'Chó trong xóm',
    about: 'Vàng và Ú thì rượt mình, Mực và Bông thì dụ mình chạy theo.',
    missions: ['escape-vang', 'follow-muc', 'escape-u', 'follow-bong'],
  },
  {
    id: 'favours',
    title: 'Giúp người trong xóm',
    about: 'Đem quà vặt giùm bà Sáu, thử chuông mới cho chú Bảy, đạp xe quanh làng.',
    missions: ['snack-delivery', 'bell-ride', 'village-loop'],
  },
  {
    id: 'old-lists',
    title: 'Nhiệm vụ ẩn',
    about: 'Hai mươi câu đố trong Sổ tay, không có la bàn chỉ đường. Có câu phải chơi hai người.',
    missions: ['old-list', 'old-list-long'],
  },
  {
    id: 'new-year',
    title: 'Ăn Tết Xóm Quẹo',
    about: 'Chỉ có vào dịp Tết: từ ngày đưa ông Táo tới hết mùng bảy, hoặc bật trong Cài đặt.',
    missions: ['new-year'],
  },
];

function flowOf({ id, title, about, missions }: Theme): Flow {
  const nodes: FlowNode[] = [];
  const edges: FlowEdge[] = [];
  const parts = new Map(
    missions.map((mission) => [mission as string, missionParts(mission, true)]),
  );
  for (const mission of missions) {
    const part = parts.get(mission);
    if (!part) continue;
    const definition = missionOf(mission);
    // A mission that asks for others does not say so twice.
    const inside = definition.goal.kind === 'missions' ? definition.goal.missions : null;
    if (inside) {
      nodes.push(...part.nodes.slice(0, 1));
      for (const need of inside) {
        const known = parts.get(need);
        if (known) edges.push(...join(mission, ...known.ends));
        else {
          nodes.push(rule(`done-${need}`, `Xong “${titleOf(need)}”`));
          edges.push(...chain(`done-${need}`, mission));
        }
      }
    } else {
      nodes.push(...part.nodes);
      edges.push(...fan(mission, ...part.steps));
      for (const need of needsOf(definition)) {
        const known = parts.get(need);
        if (known) edges.push(...join(mission, ...known.ends));
      }
    }
    if (definition.season) {
      nodes.push(rule('season', 'Đang dịp Tết'));
      edges.push(...chain('season', mission));
    }
    const ends = inside ? [mission] : part.ends;
    const prize =
      outfitNode(mission) ??
      reward(`prize-${mission}`, points(definition.reward), {
        facts: [['Khi', `xong “${titleOf(mission)}”`]],
      });
    nodes.push(prize);
    edges.push(...join(prize.id, ...ends));
  }
  return { id, group: 'missions', title, about, nodes, edges };
}

/** Whatever has been thought of since, and has no theme yet. */
const themed = new Set<string>(THEMES.flatMap(({ missions }) => missions));
const others = MISSIONS.map(({ id }) => id).filter(
  (id) => !themed.has(id) && !id.startsWith('story-'),
);
const OTHERS: readonly Theme[] =
  others.length === 0
    ? []
    : [{ id: 'others', title: 'Việc khác', about: 'Những nhiệm vụ mới thêm.', missions: others }];

export const MISSION_FLOWS: readonly Flow[] = [...THEMES, ...OTHERS].map(flowOf);
