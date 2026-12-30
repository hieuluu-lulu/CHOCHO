import { Color, Float32BufferAttribute, Group, type BufferGeometry } from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import {
  createPaperLantern,
  PAPER_SHAPES,
  type PaperShape,
} from '../../game/entities/Fair/paperLanternModels';
import { addBandHut } from '../../game/world/kit/bandHut';
import { addFairGate, addFairNotice, addLatticeFence } from '../../game/world/kit/fairGate';
import { addFairHut } from '../../game/world/kit/fairHut';
import { addFairMat, addLanternRack, FAIR_RACK_HOOKS } from '../../game/world/kit/fairMat';
import { addFairStall } from '../../game/world/kit/fairStalls';
import { hangOn, poleAt, stringOf } from '../../game/world/kit/lanternLine';
import type { WorldBuilder } from '../../game/world/WorldBuilder';
import { AT, built, shaped, table, type StudioAsset } from './asset';

const LANTERN = 'entities/Fair/paperLanternModels.ts';
const PAPERS = ['#E8362C', '#F7A81E', '#E8488A', '#3FA64B', '#2F86D6'] as const;
const LINE = { from: { x: -3.4, z: 0 }, to: { x: 3.4, z: 0 }, height: 3 } as const;

interface Hung {
  readonly shape: PaperShape;
  readonly x: number;
  readonly y: number;
  readonly z: number;
}

/** A lantern with its paper in a colour, which in the game every one of them gets when drawn. */
function dyed(shape: PaperShape, color: string): BufferGeometry {
  const geometry = createPaperLantern(shape, true);
  const [paint, dye] = [geometry.getAttribute('color'), geometry.getAttribute('dye')];
  const paper = new Color(color);
  const colors = Array.from({ length: paint.count }, (_, index) =>
    dye.getX(index) > 0.5
      ? paper.toArray()
      : [paint.getX(index), paint.getY(index), paint.getZ(index)],
  ).flat();
  geometry.deleteAttribute('dye');
  return geometry.setAttribute('color', new Float32BufferAttribute(colors, 3));
}

const lanterns = (hung: readonly Hung[]): BufferGeometry =>
  mergeGeometries(
    hung.map(({ shape, x, y, z }, index) =>
      dyed(shape, PAPERS[index % PAPERS.length] ?? PAPERS[0]).translate(x, y, z),
    ),
  );

/** Something that the world is built of, with lanterns on it. */
function lit(build: (world: WorldBuilder) => void, hung: readonly Hung[]): StudioAsset['make'] {
  return (kit) => {
    const parts = [built(build), shaped(() => lanterns(hung))].map((make) => make(kit));
    const object = new Group();
    object.add(...parts.map((part) => part.object));
    return {
      object,
      dispose() {
        for (const part of parts) part.dispose();
      },
    };
  };
}

/** What there is to see at đêm hội, apart from its people. */
export const FAIR_THINGS: readonly StudioAsset[] = table(
  'festive',
  [
    [
      'choi-bai',
      'Chòi ngồi chơi bài chòi',
      'world/kit/fairHut.ts',
      built((w) => {
        addFairHut(w, { ...AT, number: 3 });
      }),
    ],
    [
      'choi-cai',
      'Chòi cái (anh Hiệu, ban nhạc)',
      'world/kit/bandHut.ts',
      built((w) => {
        addBandHut(w, AT);
      }),
    ],
    [
      'cong-bai-hoi',
      'Cổng tre bãi hội',
      'world/kit/fairGate.ts',
      built((w) => {
        addFairGate(w, { ...AT, width: 2.8, text: 'BÃI HỘI' });
      }),
    ],
    [
      'bang-dem-hoi',
      'Bảng báo đêm hội',
      'world/kit/fairGate.ts',
      built((w) => {
        addFairNotice(w, AT);
      }),
    ],
    [
      'rao-mat-cao',
      'Rào tre mắt cáo',
      'world/kit/fairGate.ts',
      built((w) => {
        addLatticeFence(w, { x: -2, z: 0, length: 4 });
      }),
    ],
    [
      'sap-do-choi-hoi',
      'Hàng đồ chơi đêm hội',
      'world/kit/fairStalls.ts',
      built((w) => {
        addFairStall(w, { ...AT, goods: 'toys' });
      }),
    ],
    [
      'sap-keo-hoi',
      'Hàng kẹo đêm hội',
      'world/kit/fairStalls.ts',
      built((w) => {
        addFairStall(w, { ...AT, goods: 'sweets' });
      }),
    ],
    [
      'chieu-lam-long-den',
      'Chiếu làm lồng đèn, có đèn dầu',
      'world/kit/fairMat.ts',
      built((w) => {
        addFairMat(w, AT);
      }),
    ],
    [
      'gian-long-den',
      'Giàn treo lồng đèn làm xong',
      'world/kit/fairMat.ts',
      lit(
        (w) => {
          addLanternRack(w, AT);
        },
        FAIR_RACK_HOOKS.map(([x, y, z], index) => ({
          ...{ x, y, z },
          shape: index < 4 ? 'star' : index % 2 ? 'globe' : 'bulb',
        })),
      ),
    ],
    [
      'day-long-den-giay',
      'Dây lồng đèn giấy',
      LANTERN,
      lit(
        (w) => {
          w.place({}, (prop) => {
            const parts = [poleAt(LINE.from, 3), poleAt(LINE.to, 3), ...stringOf(LINE)];
            for (const { geometry, color } of parts) prop.shape(geometry, color);
          });
        },
        hangOn(LINE).map((at, index) => ({ ...at, shape: index % 2 ? 'bulb' : 'globe' })),
      ),
    ],
    [
      'long-den-giay',
      'Ba kiểu lồng đèn giấy',
      LANTERN,
      shaped(() =>
        lanterns(PAPER_SHAPES.map((shape, index) => ({ shape, x: index * 0.7 - 0.7, y: 1, z: 0 }))),
      ),
    ],
  ],
  true,
);
