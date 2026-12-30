import {
  BackSide,
  Group,
  Mesh,
  MeshBasicMaterial,
  MeshToonMaterial,
  type DataTexture,
} from 'three';
import { PLAYER_COLORS } from '../../../data/playerColors';
import type { Spot } from '../../navigation/Spot';
import { createContour } from '../celShading';
import { createHeistBasket } from './heistBasketShape';

/** How thick the line round it is, in meters. */
const LINE = 0.011;

/** Thúng: the wide basket by the path into which everything goes that is brought back. */
export class HeistBasket {
  readonly object = new Group();
  readonly #contour: Mesh;

  constructor({ x, z }: Spot, floor: number, tones: DataTexture) {
    this.object.name = 'heist-basket';
    this.object.position.set(x, floor, z);
    const shape = createHeistBasket();
    const body = new Mesh(shape, new MeshToonMaterial({ vertexColors: true, gradientMap: tones }));
    body.castShadow = true;
    body.receiveShadow = true;
    this.#contour = new Mesh(
      createContour(shape, LINE),
      new MeshBasicMaterial({ color: PLAYER_COLORS.contour, side: BackSide }),
    );
    this.object.add(body, this.#contour);
  }

  /** From afar the line is thinner than a pixel. */
  setDetail(outline: boolean): void {
    this.#contour.visible = outline;
  }
}
