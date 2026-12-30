import {
  ExtrudeGeometry,
  Group,
  Mesh,
  MeshToonMaterial,
  PlaneGeometry,
  Shape,
  type Texture,
} from 'three';
import { CHOI_CARDS, suitOf, type ChoiCard, type ChoiSuit } from '../../data/choi';
import { CHOI_ART } from '../../data/choiArt';
import { INKS, SHEET } from '../../data/choiArt/pen';
import { lettersOf, Painting } from '../../game/entities/Bikes/Painting';
import { viFair } from '../../ui/strings/viFair';
import { paintPicture } from '../../utils/paintPicture';
import { table, type StudioAsset } from './asset';

/** In meters: a head as wide as a hand, and a stick to hold it by. */
const CARD = { width: 0.1, head: 0.142, stick: 0.075, grip: 0.028, thick: 0.007 } as const;
const PAPER = { width: 0.086, height: 0.13, above: 0.005 } as const;
const WOOD = '#D9A652';
/** Pixels of the paper, with the picture above and the name of the card below it. */
const PIXELS = { width: 480, height: Math.round((480 * PAPER.height) / PAPER.width) } as const;

const FILES: Readonly<Record<ChoiSuit, string>> = {
  van: 'data/choiArt/van.ts',
  'van-two': 'data/choiArt/vanTwo.ts',
  sach: 'data/choiArt/sach.ts',
};
/** The plate below the picture has the colour of the suit, as in the hand of the player. */
const PLATES: Readonly<Record<ChoiSuit, readonly [plate: string, letters: string]>> = {
  van: ['#b32a1b', '#fff6e0'],
  'van-two': [INKS.black, '#fff6e0'],
  sach: [INKS.paper, INKS.black],
};

function paintCard(
  card: ChoiCard,
  context: CanvasRenderingContext2D,
  width: number,
  height: number,
): void {
  const suit = suitOf(CHOI_CARDS.indexOf(card));
  const [plate, letters] = PLATES[suit];
  const { name } = viFair.cards[card];
  const top = (width * SHEET.height) / SHEET.width;
  context.fillStyle = INKS.paper;
  context.fillRect(0, 0, width, height);
  paintPicture(context, CHOI_ART[card], width);
  context.fillStyle = plate;
  context.fillRect(0, top, width, height - top);
  if (suit === 'sach') {
    context.fillStyle = INKS.black;
    context.fillRect(0, top, width, 6);
  }
  context.fillStyle = letters;
  context.font = lettersOf(84);
  context.textAlign = 'center';
  context.textBaseline = 'middle';
  context.fillText(name, width / 2, (top + height) / 2 + 8, width - 30);
}

function paddle(): ExtrudeGeometry {
  const [side, grip, bottom] = [CARD.width / 2, CARD.grip / 2, -CARD.head / 2];
  const shape = new Shape();
  shape.moveTo(-side, -bottom - 0.01);
  shape.quadraticCurveTo(-side, -bottom, -side + 0.01, -bottom);
  shape.lineTo(side - 0.01, -bottom);
  shape.quadraticCurveTo(side, -bottom, side, -bottom - 0.01);
  shape.lineTo(side, bottom + 0.006);
  shape.bezierCurveTo(side, bottom - 0.014, grip, bottom - 0.008, grip, bottom - 0.03);
  shape.lineTo(grip, bottom - CARD.stick);
  shape.lineTo(-grip, bottom - CARD.stick);
  shape.lineTo(-grip, bottom - 0.03);
  shape.bezierCurveTo(-grip, bottom - 0.008, -side, bottom - 0.014, -side, bottom + 0.006);
  return new ExtrudeGeometry(shape, { depth: CARD.thick, bevelEnabled: false, curveSegments: 8 });
}

/** A thẻ bài chòi as one holds it: the picture has to be known by it from an arm's length. */
function bamboo(card: ChoiCard): StudioAsset['make'] {
  return ({ tones }) => {
    const painting = new Painting(PIXELS.width, PIXELS.height, (context, width, height) => {
      paintCard(card, context, width, height);
    });
    const print: Texture | null = painting.texture;
    const wood = new MeshToonMaterial({ color: WOOD, gradientMap: tones });
    const paper = new MeshToonMaterial({ map: print, gradientMap: tones });
    const [body, sheet] = [
      new Mesh(paddle(), wood),
      new Mesh(new PlaneGeometry(PAPER.width, PAPER.height), paper),
    ];
    body.castShadow = true;
    sheet.position.set(0, PAPER.above - 0.0045, CARD.thick + 0.0004);
    // It stands on its stick, and looks at whoever looks at it: north, like everybody.
    const upright = new Group();
    upright.add(body, sheet);
    upright.position.y = CARD.head / 2 + CARD.stick;
    upright.rotation.y = Math.PI;
    const object = new Group();
    object.add(upright);
    return {
      object,
      dispose() {
        for (const { geometry } of [body, sheet]) geometry.dispose();
        for (const material of [wood, paper]) material.dispose();
        painting.dispose();
      },
    };
  };
}

/** The twenty-seven cards of bài chòi, each to be judged by itself. */
export const CHOI_CARD_THINGS: readonly StudioAsset[] = table(
  'items',
  CHOI_CARDS.map(
    (card, index) =>
      [
        `the-bai-${card}`,
        `Thẻ bài chòi: ${viFair.cards[card].name}`,
        FILES[suitOf(index)],
        bamboo(card),
      ] as const,
  ),
  true,
);
