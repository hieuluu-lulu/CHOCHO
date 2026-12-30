import type { AnimalPlacement } from '../../data/animals';
import type { DogProfile } from '../../data/dogs';
import type { FolkGroup, FolkTask } from '../../data/folk';
import type { SpeakerId } from '../../data/story';
import { COUNTRY_DOGS, HEIST_DOGS } from '../../game/world/countryside/countryDogs';
import { NEIGHBORHOOD_ANIMALS } from '../../game/world/neighborhood/neighborhoodAnimals';
import { NEIGHBORHOOD_DOGS } from '../../game/world/neighborhood/neighborhoodDogs';
import { NEIGHBORHOOD_FOLK } from '../../game/world/neighborhood/neighborhoodFolk';
import { NEIGHBORHOOD_STORY } from '../../game/world/neighborhood/neighborhoodStory';
import { stringsOf } from '../../ui/strings';
import { CROWD_NAMES, TASK_NAMES } from './crowdNames';
import { meters, type Marker, type Point } from './marker';

const { story } = stringsOf('vi');

const WHERE: Readonly<Record<SpeakerId, string>> = {
  ti: 'ngã tư, cạnh tạp hóa',
  na: 'ngã tư, cạnh tạp hóa',
  'bac-tu': 'sau quầy tạp hóa',
  'co-hanh': 'quét sân đình',
  'chu-bay': 'tiệm sửa xe cuối chợ',
  'ba-sau': 'sạp trái cây ở chợ',
  'ong-lai': 'cuối bến đò, trên đò',
  mother: 'ở nhà, sau bàn trà',
  father: 'cuốc bờ ruộng cạnh sân đình, tối về nhà',
};

const PEOPLE: readonly Marker[] = NEIGHBORHOOD_STORY.villagers.map(({ id, x, z }) => ({
  ...{ id: `person-${id}`, layer: 'people', name: story.speakers[id], x, z },
  facts: [['Ban ngày', WHERE[id]]],
}));

const middle = (spots: readonly Point[]): Point => ({
  x: spots.reduce((sum, { x }) => sum + x, 0) / spots.length,
  z: spots.reduce((sum, { z }) => sum + z, 0) / spots.length,
});

/** "5 cấy lúa, 1 gánh đồ". */
function busyWith(tasks: readonly FolkTask[]): string {
  return [...new Set(tasks)]
    .map((task) => {
      const count = tasks.filter((each) => each === task).length;
      return `${String(count)} ${TASK_NAMES[task]}`;
    })
    .join(', ');
}

function companyOf({ id, people }: FolkGroup): Marker {
  // Whoever has another place for the night has the same looks there.
  const here = people.filter(({ when }) => when === undefined);
  const known = CROWD_NAMES[id];
  const field = /^field-(\d+)$/.exec(id)?.[1];
  const name = known ?? (field ? `Người làm ruộng, nhóm ${field}` : 'Người trong làng');
  return {
    ...{ id: `crowd-${id}`, layer: 'crowd', name, ...middle(here.length > 0 ? here : people) },
    facts: [
      ['Có', `${String(new Set(people.map(({ seed }) => seed)).size)} người`],
      ['Đang', busyWith(here.map(({ task }) => task))],
    ],
  };
}

const CROWD: readonly Marker[] = NEIGHBORHOOD_FOLK.filter(({ people }) => people.length > 0).map(
  companyOf,
);

const REACTIONS: Readonly<Record<DogProfile['reaction'], string>> = {
  chase: 'sủa rồi rượt theo',
  flee: 'bỏ chạy, dụ mình chạy theo',
};
const HAUNTS: Readonly<Record<string, string>> = {
  vang: 'sân nhà có cổng mở ở ngã tư',
  muc: 'góc sân giếng, cạnh lối tắt',
  u: 'sau dãy sạp chợ',
  bong: 'trước chòi bác câu cá, bờ sông',
  lu: 'lò gạch cũ',
  dom: 'xóm Đồng',
  mit: 'vườn cây trên cồn',
  ven: 'sân nhà ông Cửu, giữ đống dép',
  khoang: 'sân nhà ông Cửu, giữ đống dép',
  coc: 'sân nhà ông Cửu, giữ đống dép',
};

const DOGS: readonly Marker[] = [...NEIGHBORHOOD_DOGS, ...COUNTRY_DOGS, ...HEIST_DOGS].map(
  ({ profile, x, z }) => ({
    ...{ id: `dog-${profile.id}`, layer: 'dogs', name: `Chó ${profile.displayName}`, x, z },
    radius: profile.leashRadius,
    facts: [
      ['Ở', HAUNTS[profile.id] ?? 'trong làng'],
      ['Bị chọc thì', REACTIONS[profile.reaction]],
      ['Để ý từ', meters(profile.detectionRadius)],
      ['Đi xa nhà nhất', `${meters(profile.leashRadius)} (vòng tròn trên bản đồ)`],
      ['Chạy', `${meters(profile.runSpeed)}/giây`],
    ],
  }),
);

const spot = ([x, z]: readonly [x: number, z: number]): Point => ({ x, z });

/** What an animal is called on the map, where it is, and what it does there. */
function creature(
  placement: AnimalPlacement,
): Point & Pick<Marker, 'name' | 'way'> & { readonly what: string } {
  switch (placement.kind) {
    case 'buffalo':
    case 'cow': {
      const count = String(placement.members.length);
      const kind = placement.kind === 'buffalo' ? 'trâu' : 'bò';
      return {
        ...middle(placement.members),
        name: `Đàn ${kind} (${count} con)`,
        what: `gặm cỏ; vẫy khăn đỏ chọc thì ${kind} dí`,
      };
    }
    case 'chicken': {
      const { minX, maxX, minZ, maxZ } = placement.range;
      return {
        ...{ x: (minX + maxX) / 2, z: (minZ + maxZ) / 2 },
        name: `Bầy gà (${String(placement.count)} con)`,
        what: placement.rooster ? 'bới đất, có gà trống gáy sáng' : 'bới đất trong sân',
      };
    }
    case 'duck':
      return {
        ...middle(placement.route.map(spot)),
        name: `Bầy vịt (${String(placement.count)} con)`,
        way: [...placement.route, ...placement.route.slice(0, 1)].map(spot),
        what: placement.afloat ? 'bơi vòng vòng trên nước' : 'đi thành hàng, băng qua đường',
      };
    case 'cat':
      return { ...spot(placement.home), name: 'Mèo', what: 'ngủ, liếm lông, vuốt được' };
    case 'egret':
      return {
        ...spot(placement.spots[0] ?? [0, 0]),
        name: `Cò trắng (${String(placement.count ?? 1)} con)`,
        what: placement.riding === undefined ? 'lội ruộng, bay từng đàn' : 'đậu trên lưng trâu',
      };
    case 'roost':
      return {
        ...middle(placement.shore.map(spot)),
        name: `Cò về tổ (${String(placement.count)} con)`,
        what: 'làm tổ trên cây giữa hồ, bay đi bay về cả ngày',
      };
    case 'skein':
      return {
        ...spot(placement.route[0] ?? [0, 0]),
        name: `Đàn cò bay chữ V (${String(placement.count)} con)`,
        way: [...placement.route, ...placement.route.slice(0, 1)].map(spot),
        what: `bay vòng ở độ cao ${meters(placement.height)}`,
      };
  }
}

/** Each is known by its kind, and by the how-manieth of that kind it is. */
const ANIMALS: readonly Marker[] = NEIGHBORHOOD_ANIMALS.map((placement, index) => {
  const before = NEIGHBORHOOD_ANIMALS.slice(0, index);
  const count = before.filter(({ kind }) => kind === placement.kind).length + 1;
  const { what, ...rest } = creature(placement);
  return {
    ...{ id: `animal-${placement.kind}-${String(count)}`, layer: 'animals', ...rest },
    facts: [['Làm gì', what]],
  };
});

/** Whoever lives in the village: those with a name, everybody else, the dogs and the animals. */
export const LIVING: readonly Marker[] = [...PEOPLE, ...CROWD, ...DOGS, ...ANIMALS];
