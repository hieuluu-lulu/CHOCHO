import type { FolkFace, FolkLook } from '../../../data/folk';
import { PLAYER_COLORS } from '../../../data/playerColors';
import type { FaceModel } from '../Figure/face/bindFaces';
import type { FaceStyle } from '../Figure/face/faceTraits';
import { FeaturePainter } from '../Figure/face/FeaturePainter';
import type { CrewMember } from '../Figure/FigureCrew';
import type { FigurePart } from '../Figure/figureModel';
import { HEAD as USUAL, Skull } from '../Figure/figureSkull';
import { createFolkGeometry, HEAD } from './folkModel';

const [WIDTH, HEIGHT, DEPTH] = HEAD;
/** Everybody of the crowd has the same head. */
const SKULL = new Skull(
  { head: { width: WIDTH / USUAL.x, height: HEIGHT / USUAL.y }, cheeks: 0, jaw: 0 },
  DEPTH,
);

const EYES: Readonly<Record<FolkFace['eyes'], FaceStyle['face']['eyes']>> = {
  round: { kind: 'round', size: 0.86, apart: 0.122 },
  wide: { kind: 'round', size: 1.06, apart: 0.128 },
  narrow: { kind: 'narrow', size: 1, apart: 0.12 },
  smiling: { kind: 'smiling', size: 0.92, apart: 0.124 },
};
const TILTS: Readonly<Record<FolkFace['brows'], number>> = {
  thin: -0.06,
  thick: 0,
  raised: -0.26,
  slanted: 0.24,
};

/** What the face of one of the crowd is painted with, in broad strokes. */
export function faceModelOf({ face, colors }: FolkLook): FaceModel {
  const style: FaceStyle = {
    face: {
      eyes: EYES[face.eyes],
      brows: {
        thick: face.brows === 'thick' ? 0.0145 : 0.0085,
        length: 0.06,
        tilt: TILTS[face.brows],
        cocked: 0,
      },
      mouth: face.mouth === 'grin' && face.old ? 'betel' : face.mouth === 'grin' ? 'grin' : 'smile',
      beard: face.beard === 'moustache' || face.beard === 'full' ? 'brush' : 'none',
      blush: face.blush ? 1 : 0,
      marks: [],
    },
    colors: { ...PLAYER_COLORS, blush: '#EE9484', skin: colors.skin, hair: colors.hair },
  };
  return { painter: new FeaturePainter(style, 'plain'), skull: SKULL };
}

/** Somebody of the crowd as one of a crew; `worn` is what else is on their bones. */
export function folkMember(look: FolkLook, worn: readonly FigurePart[] = []): CrewMember {
  const { scale, headScale } = look;
  return { geometry: createFolkGeometry(look, worn), scale, headScale, face: faceModelOf(look) };
}
