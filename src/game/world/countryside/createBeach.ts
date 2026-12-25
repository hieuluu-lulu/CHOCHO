import { Color, Group, Mesh } from 'three';
import { PALETTE } from '../../../data/palette';
import { createGroundMaterial } from '../ground/groundMaterial';
import { Soil, type Corner } from '../ground/Soil';
import { EAST_LAND } from '../neighborhood/layout';
import { COAST, intoPath, intoSand } from './seaLayout';

/** The coast is laid out in pieces so long, so that what lies in the haze is not drawn. */
const PIECE = 34;
/** Patches across it, and how long each of them is. */
const COLUMNS = 30;
const ROW = 1.7;
/** It begins a little before the dune does, under the grass, and ends where nobody sees the bed. */
const BEFORE = 0.6;
const SUNK = -0.03;
const BELOW = 9;
/** The sand is dark up to here from the still water: the waves have just been there. */
const WET = { from: 0.4, to: 3 } as const;

/** The dune and the beach, painted like all other ground, from haze to haze. */
export function createBeach(): Group {
  const object = new Group();
  object.name = 'beach';
  const material = createGroundMaterial();
  const pieces = Math.ceil((EAST_LAND.maxZ - EAST_LAND.minZ) / PIECE);
  for (let piece = 0; piece < pieces; piece += 1) {
    const mesh = new Mesh(lay(EAST_LAND.minZ + piece * PIECE), material);
    mesh.name = `beach-${String(piece)}`;
    mesh.receiveShadow = true;
    object.add(mesh);
  }
  return object;
}

function lay(fromZ: number): ReturnType<Soil['build']> {
  const soil = new Soil();
  const rows = PIECE / ROW;
  const grid = Array.from({ length: rows + 1 }, (_, row) => {
    const z = fromZ + row * ROW;
    const [west, east] = [COAST.plan.foot - BEFORE, COAST.shoreAt(z) + BELOW];
    return Array.from({ length: COLUMNS + 1 }, (_column, column) =>
      corner(west + ((east - west) * column) / COLUMNS, z),
    );
  });
  grid.forEach((line, row) => {
    const next = grid[row + 1];
    if (!next) return;
    line.forEach((at, column) => {
      const [beside, across, ahead] = [line[column + 1], next[column + 1], next[column]];
      if (beside && across && ahead) soil.quad(at, beside, across, ahead);
    });
  });
  return soil.build();
}

const [dry, wet, earth, mixed] = [
  new Color(PALETTE.sandPale),
  new Color(PALETTE.sandWet),
  new Color(PALETTE.earthPath),
  new Color(),
];

function corner(x: number, z: number): Corner {
  const height = COAST.heightAt(x, z);
  const inland = COAST.inland(x, z);
  const damp = 1 - Math.min(Math.max((inland - WET.from) / (WET.to - WET.from), 0), 1);
  // The path is of earth, until the sand has covered it.
  const sandy = Math.min(Math.max(intoSand(x, z) / 5 + 1, 0), 1);
  const tint = mixed.copy(earth).lerp(dry, sandy).lerp(wet, damp);
  return {
    at: [x, height > 0 ? height : SUNK, z],
    lay: [Math.max(intoSand(x, z), intoPath(x, z)), 0, 0],
    tint: `#${tint.getHexString()}`,
  };
}
