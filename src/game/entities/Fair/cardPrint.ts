import { cardAt, suitOf, type ChoiSuit } from '../../../data/choi';
import { CHOI_ART } from '../../../data/choiArt';
import { INKS, SHEET } from '../../../data/choiArt/pen';
import { paintPicture } from '../../../utils/paintPicture';
import { Painting } from '../Bikes/Painting';

const [WIDTH, HEIGHT] = [240, 328];
const MARGIN = 9;
const ROUND = 40;
/** Below the picture there is a strip in the colour of the suit, as on the board of the game. */
const STRIPS: Readonly<Record<ChoiSuit, string>> = {
  ...{ van: '#b32a1b', 'van-two': INKS.black, sach: '#d9b56c' },
};

/** What is printed on the paper of a card; it can be painted over with that of another one. */
export class CardPrint {
  readonly #painting: Painting;
  #card = -1;

  constructor() {
    this.#painting = new Painting(WIDTH, HEIGHT, (context) => {
      paint(context, this.#card);
    });
  }

  get texture(): Painting['texture'] {
    return this.#painting.texture;
  }

  show(card: number): void {
    if (card === this.#card) return;
    this.#card = card;
    this.#painting.renew();
  }

  dispose(): void {
    this.#painting.dispose();
  }
}

/** The same picture as the player has on the board of the game, on paper with round corners. */
function paint(context: CanvasRenderingContext2D, index: number): void {
  const card = cardAt(index);
  context.save();
  context.beginPath();
  context.roundRect(3, 3, WIDTH - 6, HEIGHT - 6, ROUND);
  context.clip();
  context.fillStyle = INKS.paper;
  context.fillRect(0, 0, WIDTH, HEIGHT);
  if (card !== null) {
    const width = WIDTH - MARGIN * 2;
    const high = (width * SHEET.height) / SHEET.width;
    context.fillStyle = STRIPS[suitOf(index)];
    context.fillRect(0, MARGIN + high, WIDTH, HEIGHT);
    context.translate(MARGIN, MARGIN);
    paintPicture(context, CHOI_ART[card], width);
  }
  context.restore();
}
