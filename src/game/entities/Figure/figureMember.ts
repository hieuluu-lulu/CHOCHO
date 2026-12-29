import type { FigureLook } from '../../../data/figureLooks';
import type { FaceModel } from './face/bindFaces';
import { FeaturePainter } from './face/FeaturePainter';
import type { CrewMember } from './FigureCrew';
import { createFigureGeometry } from './figureModel';
import { Skull } from './figureSkull';

/** What the face of somebody with a name is painted with. */
export function faceModelOf(look: FigureLook): FaceModel {
  return { painter: new FeaturePainter(look), skull: new Skull(look.face) };
}

/** Somebody with a name as one of a crew. */
export function figureMember(look: FigureLook): CrewMember {
  const { scale, headScale } = look;
  return {
    geometry: createFigureGeometry(look).geometry,
    ...{ scale, headScale, face: faceModelOf(look) },
  };
}
