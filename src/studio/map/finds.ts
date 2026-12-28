import { EXPLORATION_CONFIG } from '../../data/collectibles';
import { SECRET_CONFIG, SECRETS, type SecretDefinition, type SecretId } from '../../data/secrets';
import { STORY_THINGS, type StoryThingFlag, type StoryThingKind } from '../../data/story';
import { NEIGHBORHOOD_FINDS } from '../../game/world/neighborhood/neighborhoodFinds';
import { NEIGHBORHOOD_SECRETS } from '../../game/world/neighborhood/neighborhoodSecrets';
import { NEIGHBORHOOD_STORY } from '../../game/world/neighborhood/neighborhoodStory';
import { stringsOf } from '../../ui/strings';
import { capital, number, points, type Fact, type Marker } from './marker';

const { progress } = stringsOf('vi');

const PLACES: readonly Marker[] = NEIGHBORHOOD_FINDS.places.map(({ id, x, z, radius }) => ({
  ...{ id: `place-${id}`, layer: 'places', name: progress.places[id], x, z, radius },
  facts: [
    ['Bước vào đây', 'được tính là khám phá ra một nơi'],
    ['Thưởng', points(EXPLORATION_CONFIG.placeScore)],
  ],
}));

const KEEPSAKES: readonly Marker[] = NEIGHBORHOOD_FINDS.keepsakes.map(({ id, x, z }) => ({
  ...{ id: `keepsake-${id}`, layer: 'keepsakes', name: progress.keepsakes[id].name, x, z },
  facts: [
    ['Gợi ý trong sổ tay', progress.keepsakes[id].hint],
    ['Thưởng', points(EXPLORATION_CONFIG.keepsakeScore)],
  ],
}));

const THINGS: Readonly<Record<StoryThingKind, string>> = {
  page: 'trang giấy trong danh sách của Tí và Na',
  arrow: 'mũi tên phấn Na vẽ, đi qua là được',
  stash: 'đống đồ Mực giấu',
  hat: 'cái nón bị gió thổi bay',
  ball: 'quả bóng',
  photo: 'tấm ảnh cũ',
  corner: 'góc ảnh bị rách',
  carving: 'chữ khắc',
  box: 'chiếc hộp cũ',
  key: 'chìa khóa',
  lamp: 'cột đèn chờ được thắp',
};

/** Where it lies, for things of which there are several. */
export const THING_SPOTS: Readonly<Partial<Record<StoryThingFlag, string>>> = {
  'shortcut-yard': 'sau sân giếng',
  'shortcut-house': 'bên hông nhà ngói lớn',
  'den-found': 'chân đống rơm trong vườn rau',
  'hat-steps': 'trên bậc thềm đình',
  'hat-urn': 'cạnh lư hương',
  'hat-tree': 'dưới gốc cây',
  'ball-found': 'mé đường đê',
  'page-found': 'trước cổng nhà Vàng',
  'last-page-found': 'rơi ra từ ba lô của Tí',
  'photo-seen': 'tường cạnh quầy bác Tư',
  'box-found': 'gốc đa giữa đồng',
  'key-found': 'trong đống đồ Mực giấu',
};

const STORY: readonly Marker[] = NEIGHBORHOOD_STORY.things.map(({ flag, x, z }) => {
  const kind = STORY_THINGS.find((thing) => thing.flag === flag)?.kind;
  return {
    ...{ id: `story-${flag}`, layer: 'story', x, z },
    name: capital(progress.storyFinds[flag]),
    facts: [
      ...(kind ? [['Là', THINGS[kind]] as const] : []),
      ...(THING_SPOTS[flag] ? [['Nằm ở', THING_SPOTS[flag]] as const] : []),
    ],
  };
});

function doing({ hold, times, together, deed }: SecretDefinition): readonly Fact[] {
  const facts: Fact[] = [];
  if (hold !== undefined) facts.push(['Phải giữ', `${number(hold)} giây`]);
  if (times !== undefined) facts.push(['Làm liền', `${String(times)} lần`]);
  if (together !== undefined || deed === 'double') facts.push(['Cần', 'một người bạn chơi chung']);
  return facts;
}

/** Those that are done at one place; where others are done is up to whoever does them. */
const HIDDEN: readonly Marker[] = SECRETS.flatMap((secret: SecretDefinition) => {
  const spot = secret.at && NEIGHBORHOOD_SECRETS[secret.at];
  if (!spot) return [];
  const { x, z, radius } = spot;
  const text = progress.secrets[secret.id as SecretId];
  return [
    {
      ...{ id: `secret-${secret.id}`, layer: 'secrets' as const, name: text.name, x, z, radius },
      facts: [
        ['Câu đố', text.riddle],
        ...doing(secret),
        ['Thưởng', points(SECRET_CONFIG.score)],
      ] as const,
    },
  ];
});

/** Whatever is there to be found: places, keepsakes, things of the story and secrets. */
export const FINDS: readonly Marker[] = [...PLACES, ...KEEPSAKES, ...STORY, ...HIDDEN];
