import { DIALOGUES, type StoryDialogue } from '../../data/dialogues';
import { DOG_PROFILES } from '../../data/dogs';
import {
  MISSIONS,
  type LessonId,
  type MissionDefinition,
  type MissionId,
} from '../../data/missions';
import { OUTFITS } from '../../data/outfits';
import type { PastimeId } from '../../data/pastimes';
import { STORY_THINGS, type SpeakerId } from '../../data/story';
import type { StoryFlag } from '../../data/storyFlags';
import { stringsOf } from '../../ui/strings';
import { THING_SPOTS } from '../map/finds';
import { capital, points, type Fact } from '../map/marker';
import { reward, rule, task, thing, type FlowNode } from './flow';
import { allOf, anyOf } from './spots';

const { progress, story } = stringsOf('vi');
const DEFINITIONS: readonly MissionDefinition[] = MISSIONS;
const TALKS: readonly StoryDialogue[] = DIALOGUES;

/** What a lesson is called in a box, and where one goes for it. */
interface Lesson {
  readonly name: string;
  readonly place?: string;
  readonly also?: readonly string[];
  readonly pastimes?: readonly PastimeId[];
}
const LESSONS: Readonly<Record<LessonId, Lesson>> = {
  walk: { name: 'Đi lại' },
  look: { name: 'Xoay nhìn quanh' },
  sprint: { name: 'Chạy nhanh' },
  jump: { name: 'Nhảy' },
  greet: { name: 'Vẫy tay chào' },
  ride: { name: 'Đạp xe', place: 'game-bicycle' },
  throw: { name: 'Ném dép' },
  ring: { name: 'Bấm chuông cho chó rượt', place: 'dog-vang' },
  lure: { name: 'Ném dép dụ chó', place: 'dog-vang' },
  'cross-river': { name: 'Đi đò qua sông', place: 'game-ferry-village', pastimes: ['ferry'] },
  'catch-fish': { name: 'Câu một con cá', ...anyOf('fishing-'), pastimes: ['fishing'] },
  'fly-kite': { name: 'Thả diều lên cao', ...anyOf('game-kite-'), pastimes: ['kite'] },
  'beat-drum': { name: 'Đánh trống trường', place: 'game-drum', pastimes: ['drum'] },
  'plant-rice': { name: 'Cấy lúa', place: 'job-planting', pastimes: ['planting'] },
  'ride-buffalo': { name: 'Cưỡi trâu', place: 'game-buffalo', pastimes: ['buffalo'] },
  'play-football': { name: 'Ghi một bàn', place: 'game-football', pastimes: ['football'] },
  'join-feast': { name: 'Ngồi vào mâm giỗ', place: 'game-feast', pastimes: ['feast'] },
  'visit-pagoda': {
    ...{ name: 'Thắp hương, lạy Phật, cúng dường' },
    ...{ place: 'game-rite-incense', pastimes: ['worship'] },
  },
  'bring-offering': {
    ...{ name: 'Đặt quà lên bàn thờ' },
    ...{ place: 'game-altar', pastimes: ['gift', 'shop'] },
  },
  'sell-fish': { name: 'Bán cá', ...anyOf('fish-buyer-'), pastimes: ['trade'] },
  'pick-tea': { name: 'Hái đầy một gùi chè', place: 'job-tea', pastimes: ['tea'] },
  'deliver-parcel': { name: 'Giao một thùng hàng', place: 'job-depot', pastimes: ['delivery'] },
  swim: { name: 'Bơi một vòng', place: 'place-beach' },
  float: { name: 'Mượn phao nằm chơi', place: 'game-rings', pastimes: ['swim-ring'] },
  'jump-in': { name: 'Nhảy cầu xuống biển', place: 'game-jetty' },
  'hide-and-seek': { name: 'Chơi một ván trốn tìm', place: 'game-hide', pastimes: ['hide'] },
  'raid-garden': { name: 'Hái trộm một ván', place: 'game-raid', pastimes: ['raid'] },
  'tug-of-war': { name: 'Kéo co một hiệp', place: 'game-tug', pastimes: ['tug'] },
  'boat-race': { name: 'Đua ghe một vòng', place: 'game-race', pastimes: ['race'] },
  'group-photo': { name: 'Chụp một tấm hình có thêm người khác' },
  'play-choi': { name: 'Chơi bài chòi đêm hội', place: 'game-choi', pastimes: ['choi'] },
  'sandal-heist': { name: 'Lấy lại dép một ván', place: 'game-heist', pastimes: ['heist'] },
  'raise-animals': {
    name: 'Mua con giống, thả ra sân sau, cho ăn bữa đầu',
    ...{ place: 'job-stock', also: ['home-backyard'], pastimes: ['yard'] },
  },
  'carry-lantern': { name: 'Làm đèn, đi rước đèn', place: 'game-lantern', pastimes: ['lantern'] },
  'race-bikes': { name: 'Đua xe đạp một vòng', place: 'game-bikes', pastimes: ['bikes'] },
  'wish-new-year': { name: 'Chúc Tết người lớn', place: 'tet-pot', pastimes: ['wish'] },
  'wrap-cake': { name: 'Gói một cái bánh chưng', place: 'tet-mat', pastimes: ['cake'] },
  'treat-lion': { name: 'Lì xì cho lân', place: 'tet-lion', pastimes: ['lion'] },
};

export function missionOf(id: MissionId): MissionDefinition {
  const mission = DEFINITIONS.find((each) => each.id === id);
  if (!mission) throw new Error(`No mission ${id}`);
  return mission;
}

export const needsOf = ({ requires }: MissionDefinition): readonly string[] =>
  requires === undefined ? [] : typeof requires === 'string' ? [requires] : requires;

export const titleOf = (id: string): string =>
  Object.hasOwn(progress.missions, id) ? progress.missions[id as MissionId].title : id;

/** Whoever has to be talked to for something to have happened; the first who can tell. */
function tellersOf(flag: StoryFlag): readonly SpeakerId[] {
  return TALKS.find((talk) => talk.grants?.includes(flag))?.by ?? [];
}

/** "bác Tư" within a line; Tí and Na have nothing before their names. */
function named(id: SpeakerId): string {
  const name = story.speakers[id];
  return name.includes(' ') ? name.charAt(0).toLowerCase() + name.slice(1) : name;
}

/** What one does for a flag of the story: go and find a thing, or talk to somebody. */
function flagNode(prefix: string, flag: StoryFlag): FlowNode {
  const id = `${prefix}-${flag}`;
  const note: string | undefined = (THING_SPOTS as Readonly<Record<string, string>>)[flag];
  if (STORY_THINGS.some((each) => each.flag === flag))
    return thing(id, capital(progress.storyFinds[flag as keyof typeof progress.storyFinds]), {
      place: `story-${flag}`,
      ...(note !== undefined && { note }),
    });
  const [first, ...others] = tellersOf(flag);
  if (first === undefined)
    return task(id, 'Mang quà vặt tới sân đình', { place: 'person-co-hanh' });
  return task(id, `Nói chuyện với ${[first, ...others].map(named).join(' và ')}`, {
    place: `person-${first}`,
  });
}

/** Everything that a mission asks for, each as a box of its own. */
export function stepsOf(mission: MissionDefinition): readonly FlowNode[] {
  const { goal, id } = mission;
  switch (goal.kind) {
    case 'flags':
      return goal.flags.map((flag) => flagNode(id, flag));
    case 'lessons':
      return goal.lessons.map((lesson) => {
        const { name, ...rest } = LESSONS[lesson];
        const facts: readonly Fact[] = [['Cách làm', progress.lessons[lesson].desktop]];
        return task(`${id}-${lesson}`, name, { ...rest, facts });
      });
    case 'challenge': {
      const name = progress.records[goal.challenge];
      const isDog = Object.hasOwn(DOG_PROFILES, goal.challenge);
      const at = isDog ? `dog-${goal.challenge}` : `course-${goal.challenge}`;
      return [task(`${id}-${goal.challenge}`, name, { place: at })];
    }
    case 'keepsakes':
      return [
        thing(
          `${id}-keepsakes`,
          `Nhặt đủ ${String(goal.count)} kỷ vật`,
          allOf('keepsake-', goal.count),
        ),
      ];
    case 'places':
      return [
        rule(
          `${id}-places`,
          `Đi tới ${String(goal.count)} nơi trong làng`,
          allOf('place-', goal.count),
        ),
      ];
    case 'secrets':
      return [
        rule(`${id}-secrets`, `Tìm ra ${String(goal.count)} bí mật`, allOf('secret-', goal.count)),
      ];
    case 'missions':
      return goal.missions.map((each) => rule(`${id}-${each}`, `Xong “${titleOf(each)}”`));
  }
}

const outfitOf = (id: string): string | null => {
  const outfit = OUTFITS.find((each) => 'mission' in each && each.mission === id);
  return outfit ? progress.outfits[outfit.id] : null;
};

/** What a mission is about, as it says itself in the journal. */
function factsOf(mission: MissionDefinition): readonly Fact[] {
  const { hint } = progress.missions[mission.id as MissionId];
  const facts: Fact[] = [
    ['Gợi ý cho người chơi', hint],
    ['Thưởng', points(mission.reward)],
  ];
  const outfit = outfitOf(mission.id);
  if (outfit) facts.push(['Mở khóa', `trang phục “${outfit}”`]);
  const needs = needsOf(mission);
  if (needs.length > 0) facts.push(['Mở ra sau', needs.map(titleOf).join(', ')]);
  if (mission.awaits) facts.push(['Phải đợi', 'ngủ qua một đêm']);
  if (mission.season) facts.push(['Chỉ có', 'vào dịp Tết']);
  return facts;
}

/** The box of a mission. If there is just one thing to do for it, that is where it leads. */
export function missionNode(id: MissionId): FlowNode {
  const mission = missionOf(id);
  const steps = stepsOf(mission);
  const [only] = steps;
  const alone = steps.length === 1 ? only : undefined;
  return task(id, titleOf(id), {
    note: `+${points(mission.reward)}`,
    mission: id,
    facts: factsOf(mission),
    // What can be done in many places leads to them itself.
    ...(alone?.place !== undefined && !alone.also && { place: alone.place }),
    ...(alone?.pastimes && { pastimes: alone.pastimes }),
  });
}

/**
 * The box of a mission, and one below it for each thing to do: always, or only if there are
 * several of them.
 */
export function missionParts(
  id: MissionId,
  always = false,
): {
  readonly nodes: readonly FlowNode[];
  /** The boxes in which it ends. */
  readonly ends: readonly string[];
  readonly steps: readonly string[];
} {
  const steps = stepsOf(missionOf(id));
  const head = missionNode(id);
  if (steps.length < 2 && !always) return { nodes: [head], ends: [id], steps: [] };
  const ids = steps.map((step) => step.id);
  return { nodes: [head, ...steps], ends: ids, steps: ids };
}

/** What somebody wears who has done it; null if it unlocks nothing. */
export function outfitNode(id: MissionId): FlowNode | null {
  const outfit = outfitOf(id);
  if (!outfit) return null;
  return reward(`outfit-${id}`, `Trang phục “${outfit}”`, {
    note: 'thay ở tủ áo',
    place: 'home-wardrobe',
  });
}
