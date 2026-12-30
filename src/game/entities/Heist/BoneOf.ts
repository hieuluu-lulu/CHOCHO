import type { Matrix4 } from 'three';
import type { FigureBoneName } from '../Figure/figureModel';

/** Where the bones of somebody are, as drawn last; null for somebody who is not seen. */
export type BoneOf = (bone: FigureBoneName) => Matrix4 | null;
