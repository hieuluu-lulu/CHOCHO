import {
  CylinderGeometry,
  ExtrudeGeometry,
  Group,
  LatheGeometry,
  MathUtils,
  Mesh,
  MeshLambertMaterial,
  Shape,
  Vector2,
} from 'three';
import { PALETTE } from '../../data/palette';
import { mergeColoredParts, type ColoredPart } from '../../utils/mergeColoredParts';
import type { Solid } from '../physics/Solid';
import { applyRidgeUv, type SurfaceMaterials } from './surfaces';
import { WorldBuilder } from './WorldBuilder';

const PILLAR_X = 2.3;
const PILLAR_HEIGHT = 3.2;
const BEAM_HEIGHT = 0.6;
const LANTERN_X = 1.1;
const SWAY_AMPLITUDE = MathUtils.degToRad(9);
const SWAY_SPEED = 1.7;

/** Collision shapes of the gate: pillars with their wider bases, and the beam with the roof. */
export const VILLAGE_GATE_SOLIDS: readonly Solid[] = [
  ...[-PILLAR_X, PILLAR_X].flatMap((x) => [
    gateBox(x, 0.55, 0.55, 0, 0.6),
    gateBox(x, 0.375, 0.375, 0, PILLAR_HEIGHT),
  ]),
  gateBox(0, 3.4, 0.9, PILLAR_HEIGHT, PILLAR_HEIGHT + 2),
];

/**
 * Landmark: a village gate (cổng xóm) standing at the origin and spanning X. Its lanterns sway,
 * which makes a running or paused simulation visible.
 */
export class VillageGate {
  readonly object = new Group();
  readonly #lanterns: readonly Group[];

  constructor(materials: SurfaceMaterials) {
    this.object.name = 'village-gate';
    this.object.add(buildFrame(materials));

    const paper = new MeshLambertMaterial({
      color: PALETTE.warningOrange,
      emissive: PALETTE.brick,
      emissiveIntensity: 0.6,
    });
    const body = createLanternBody();
    const fittings = mergeColoredParts(createLanternFittings());
    this.#lanterns = [-LANTERN_X, LANTERN_X].map((x) => {
      const lantern = new Group();
      lantern.position.set(x, PILLAR_HEIGHT, 0);
      const glow = lit(new Mesh(body, paper));
      glow.position.y = -0.55;
      lantern.add(glow, lit(new Mesh(fittings, materials.plain)));
      this.object.add(lantern);
      return lantern;
    });
  }

  /** Poses the lanterns for a point in simulation time (seconds). */
  pose(time: number): void {
    this.#lanterns.forEach((lantern, index) => {
      lantern.rotation.z = Math.sin(time * SWAY_SPEED + index * 0.9) * SWAY_AMPLITUDE;
    });
  }
}

/** Everything that does not move: pillars, beam, sign and the two tiled roofs. */
function buildFrame(materials: SurfaceMaterials): Group {
  const world = new WorldBuilder();
  world.place({}, (prop) => {
    for (const x of [-PILLAR_X, PILLAR_X]) {
      prop.box(PALETTE.white, 1.1, 0.6, 1.1, { x }, 'brick');
      prop.box(PALETTE.stone, 1.18, 0.09, 1.18, { x, y: 0.6 }, 'plaster');
      prop.box(PALETTE.sunlitCream, 0.75, PILLAR_HEIGHT, 0.75, { x }, 'plaster');
      prop.box(PALETTE.wallWhite, 0.98, 0.18, 0.98, { x, y: PILLAR_HEIGHT - 0.44 }, 'plaster');
      // Couplet boards on both faces: red lacquer in a gilded frame.
      for (const face of [-1, 1]) {
        prop.box(PALETTE.gold, 0.4, 1.56, 0.03, { x, y: 1.07, z: face * 0.385 });
        prop.box(PALETTE.plasticRed, 0.31, 1.47, 0.05, { x, y: 1.115, z: face * 0.39 });
      }
    }

    prop.box(PALETTE.sunlitCream, 5.7, BEAM_HEIGHT, 0.7, { y: PILLAR_HEIGHT }, 'plaster');
    prop.box(PALETTE.gold, 3.5, 0.44, 0.76, { y: PILLAR_HEIGHT + 0.08 });
    prop.box(PALETTE.turquoiseDeep, 3.36, 0.34, 0.8, { y: PILLAR_HEIGHT + 0.13 });
    prop.box(PALETTE.wallWhite, 6, 0.14, 0.9, { y: PILLAR_HEIGHT + BEAM_HEIGHT - 0.07 }, 'plaster');

    const roofY = PILLAR_HEIGHT + BEAM_HEIGHT + 0.07;
    prop.shape(createCurvedRoof(6.9, 1, 0.85), PALETTE.white, { y: roofY }, 'roof');
    prop.shape(createCurvedRoof(3.4, 0.62, 0.6), PALETTE.white, { y: roofY + 0.72 }, 'roof');
    prop.box(PALETTE.roofDark, 3.3, 0.1, 0.16, { y: roofY + 0.72 + 0.57 });
  });
  return world.build('village-gate-frame', materials);
}

/** Cord, caps and tassel of a lantern, hanging from y = 0. */
function createLanternFittings(): ColoredPart[] {
  const cap = (): CylinderGeometry => new CylinderGeometry(0.13, 0.13, 0.06, 12);
  return [
    { geometry: new CylinderGeometry(0.012, 0.012, 0.3, 6), color: PALETTE.gateCharcoal, y: -0.15 },
    { geometry: cap(), color: PALETTE.gateCharcoal, y: -0.3 },
    { geometry: cap(), color: PALETTE.gateCharcoal, y: -0.8 },
    { geometry: new CylinderGeometry(0.035, 0.02, 0.2, 8), color: PALETTE.plasticRed, y: -0.93 },
  ];
}

function lit(mesh: Mesh): Mesh {
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  return mesh;
}

function gateBox(x: number, halfX: number, halfZ: number, minY: number, maxY: number): Solid {
  return { kind: 'box', x, z: 0, halfX, halfZ, yaw: 0, minY, maxY };
}

/** Gabled roof along X with flared eaves and upturned ends, resting on y = 0. */
function createCurvedRoof(length: number, halfDepth: number, height: number): ExtrudeGeometry {
  const profile = new Shape([
    new Vector2(-halfDepth, 0),
    new Vector2(halfDepth, 0),
    new Vector2(halfDepth, 0.1),
    new Vector2(halfDepth * 0.5, height * 0.4),
    new Vector2(0.1, height),
    new Vector2(-0.1, height),
    new Vector2(-halfDepth * 0.5, height * 0.4),
    new Vector2(-halfDepth, 0.1),
  ]);
  const geometry = new ExtrudeGeometry(profile, { depth: length, steps: 14, bevelEnabled: false });
  geometry.translate(0, 0, -length / 2);
  geometry.rotateY(Math.PI / 2);

  const positions = geometry.getAttribute('position');
  for (let i = 0; i < positions.count; i += 1) {
    const reach = Math.abs(positions.getX(i)) / (length / 2);
    positions.setY(i, positions.getY(i) + 0.38 * reach ** 4);
  }
  geometry.computeVertexNormals();
  applyRidgeUv(geometry, 'x');
  return geometry;
}

function createLanternBody(): LatheGeometry {
  const outline = [
    [0.1, -0.24],
    [0.21, -0.13],
    [0.25, 0],
    [0.21, 0.13],
    [0.1, 0.24],
  ] as const;
  return new LatheGeometry(
    outline.map(([radius, y]) => new Vector2(radius, y)),
    16,
  );
}
