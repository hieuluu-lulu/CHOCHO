import {
  Box3,
  ExtrudeGeometry,
  Group,
  MathUtils,
  Mesh,
  MeshStandardMaterial,
  PlaneGeometry,
  Shape,
  Vector3,
} from 'three';
import { HAUL_CONFIG, SOAK, type TumblePhase, type TumbleStyle } from '../../data/ditch';
import { PALETTE } from '../../data/palette';
import type { DitchFall, Haul } from '../../game/ditch/Ditches';
import { Tumble } from '../../game/ditch/Tumble';
import { DitchWater } from '../../game/entities/Ditch/DitchWater';
import { PlayerAnimator } from '../../game/entities/Player/PlayerAnimator';
import { PlayerCharacter } from '../../game/entities/Player/PlayerCharacter';
import { CANAL_LEVEL } from '../../game/world/terrain/Channel';
import { WorldBuilder } from '../../game/world/WorldBuilder';
import { Bather, type Bathing } from '../../scenes/ditch/Bather';
import { createRandom } from '../../utils/createRandom';
import { disposeObject3D } from '../../utils/disposeObject3D';
import { createPerformer, type Performer } from './actors';
import type { Kit } from './kit';
import { disposeShapes, type StudioModel } from './model';

const { lerp, smoothstep } = MathUtils;

/** What of a fall is to be seen: from the slip of a foot, or from one of its phases on. */
export interface DitchAct {
  readonly style: TumbleStyle;
  readonly from?: Extract<TumblePhase, 'sit' | 'climb'>;
  /** Somebody stands on the bank and pulls them out; without that they get out by themselves. */
  readonly helped?: boolean;
  /** Over and over again, after so many seconds. */
  readonly every: number;
}

/** A piece of a narrow ditch, cut out of the land: half as wide, and so long. */
const CUT = { bed: -0.62, wide: 0.6, land: 2.2, long: 2.5, below: -0.86, turf: 0.05 } as const;
/** The way across it: from the near bank, where they fall in and get out again. */
const FALL: DitchFall = {
  brink: { x: 0, y: 0.07, z: 0.56 },
  seat: { x: 0, y: CUT.bed, z: 0.06 },
  hold: { x: 0, y: CUT.bed, z: 0.14 },
  out: { x: 0, y: 0, z: 0.86 },
  ...{ inX: 0, inZ: -1, outX: 0, outZ: -1 },
};
const HAUL: Haul = {
  stand: { x: 0, y: 0.05, z: 0.74 },
  back: { x: 0, y: 0, z: 1.86 },
  grip: { x: 0, y: CUT.bed, z: 0.16 },
  out: { x: 0, y: 0, z: 0.86 },
  ...{ inX: 0, inZ: -1 },
};
const START = { teeter: { x: 0, y: 0, z: 1 }, fling: { x: 0, y: 0.35, z: 1.1 } } as const;
/** From the open side of it, and a little from the front: there the water hides nothing. */
const VIEW = {
  box: new Box3(new Vector3(-0.8, 0, -0.9), new Vector3(0.8, 2.3, 1.6)),
  from: new Vector3(-1, 0.42, -0.5).normalize(),
} as const;
/** Over a handlebar they fly a good deal higher. */
const FLIGHT = {
  ...VIEW,
  box: new Box3(VIEW.box.min, new Vector3(0.8, 2.95, 1.6)),
} as const;
const SEED = 7;
/** Who holds out a hand; and somebody else, if this one is in there. */
const HELPER: Performer = 'ti';
/** The land of the studio is flat and dry, but for the ditch. */
const LAND = {
  terrainHeight: (_x: number, z: number) => (Math.abs(z) < CUT.wide ? CUT.bed : 0),
  isMire: ({ z }: { readonly z: number }) => Math.abs(z) < CUT.wide,
};

type Line = readonly (readonly [z: number, y: number])[];
/** The land up to the lip of the near bank, seen from its side; and on down to the bed. */
const BANK: Line = [
  [CUT.land, 0],
  [CUT.wide + 0.3, 0],
  [CUT.wide + 0.06, 0.07],
  [CUT.wide - 0.07, 0.06],
];
const FOOT: Line = [[CUT.wide - 0.34, CUT.bed]];
const lower = (line: Line, down: number): Line => line.map(([z, y]) => [z, y - down]);
const across = (line: Line): Line => line.map(([z, y]) => [-z, y]);

/** A slab as long as the cut, between a line on top and one below it. */
function slab(top: Line, below: Line): ExtrudeGeometry {
  const outline = new Shape();
  top.forEach(([z, y], index) => {
    if (index === 0) outline.moveTo(z, y);
    else outline.lineTo(z, y);
  });
  for (const [z, y] of [...below].reverse()) outline.lineTo(z, y);
  const geometry = new ExtrudeGeometry(outline, { depth: CUT.long, bevelEnabled: false });
  geometry.translate(0, 0, -CUT.long / 2);
  geometry.rotateY(Math.PI / 2);
  return geometry;
}

/** Turf on top, damp earth under it, and water between the banks. */
function createCut({ materials }: Kit): { readonly object: Group; dispose(): void } {
  const world = new WorldBuilder();
  world.place({}, (prop) => {
    const { land, below, turf } = CUT;
    const under = lower(BANK, turf);
    prop.shape(slab(BANK, under), PALETTE.grassDark);
    // The other bank the other way round, so that its faces look outwards as well.
    prop.shape(slab(across(under), across(BANK)), PALETTE.grassDark);
    const near = [...under, ...FOOT];
    const floor: Line = [
      [land, below],
      [-land, below],
    ];
    prop.shape(slab([...near, ...across(near).slice().reverse()], floor), PALETTE.earthDug);
  });
  const earth = world.build('ditch-cut', materials);
  const wide = CUT.wide - 0.07 - (0.06 - CANAL_LEVEL) * 0.4;
  const water = new Mesh(
    new PlaneGeometry(CUT.long, wide * 2).rotateX(-Math.PI / 2),
    new MeshStandardMaterial({
      ...{ color: PALETTE.canalDeep, roughness: 0.2, transparent: true, opacity: 0.8 },
    }),
  );
  water.position.y = CANAL_LEVEL;
  const object = new Group();
  object.add(earth, water);
  return {
    object,
    dispose() {
      disposeShapes(object);
      water.material.dispose();
    },
  };
}

type Mutable<T> = { -readonly [Key in keyof T]: T[Key] };

/** Somebody falls into a ditch, just as they do in the game: by the same steps, with its water. */
export function ditchModel(kit: Kit, who: Performer, act: DitchAct): StudioModel {
  const figure = createPerformer(kit, who);
  const cut = createCut(kit);
  const water = new DitchWater(createRandom(SEED));
  const object = new Group();
  // The bed stands on the floor of the studio.
  const lifted = new Group();
  lifted.position.y = -CUT.below;
  lifted.add(cut.object, figure.object, water.object);
  object.add(lifted);
  const helper = act.helped ? createPerformer(kit, who === HELPER ? 'na' : HELPER) : null;
  if (helper) lifted.add(helper.object);
  const helping = new PlayerAnimator();

  const begins = act.style === 'somersault' || act.style === 'dive' ? 'fling' : 'teeter';
  let animator = new PlayerAnimator();
  let bather = new Bather(water, LAND, () => undefined);
  let fallen = begin();
  let [time, clock, grasped] = [0, 0, 0];
  const bathing: Mutable<Bathing> = {
    ...{ x: 0, y: 0, z: 0, facing: 0, sunk: false, soak: SOAK.dry, afoot: true },
  };

  function begin(): Tumble {
    const how = { style: act.style, begins: act.from ? 'under' : begins, side: 1 } as const;
    const next = new Tumble(FALL, START[begins], 0, how, () => undefined);
    if (act.helped) next.wait(act.every);
    // Whatever comes before what is to be seen has been.
    while (act.from && next.phase !== act.from) next.step(1 / 60);
    return next;
  }

  return {
    object,
    focus: begins === 'fling' ? FLIGHT : VIEW,
    step(dt) {
      [time, clock] = [time + dt, clock + dt];
      if (time >= act.every) {
        time = grasped = 0;
        fallen = begin();
        animator = new PlayerAnimator();
        bather = new Bather(water, LAND, () => undefined);
        water.clear();
      }
      fallen.step(dt);
      const { position, facing } = fallen;
      const soak = fallen.wet || fallen.dripping || fallen.over ? SOAK.green : SOAK.dry;
      if (figure instanceof PlayerCharacter) figure.soak(soak);
      animator.step(dt, {
        ...{ horizontalSpeed: 0, grounded: true },
        tumbling: fallen.over ? null : fallen,
      });
      figure.object.position.copy(position);
      figure.object.rotation.y = facing;
      figure.applyPose(animator.pose);
      figure.feel(animator.expression, dt);
      Object.assign(bathing, { x: position.x, y: position.y, z: position.z, facing });
      [bathing.sunk, bathing.soak] = [fallen.sunk, soak];
      bather.step(dt, bathing);
      if (helper) help(dt);
      water.step(dt);
      water.update(clock);
    },
    dispose() {
      cut.dispose();
      disposeObject3D(water.object);
      for (const each of [figure, helper]) {
        if (!each) continue;
        each.object.removeFromParent();
        disposeObject3D(each.object);
        each.dispose();
      }
    },
  };

  /** Down with both hands once they sit there; then back, with all their weight: see `Rescue`. */
  function help(dt: number): void {
    if (!helper) return;
    const { stand, back } = HAUL;
    const sits = fallen.phase === 'sit';
    grasped = sits ? grasped + (fallen.ready ? dt : 0) : 0;
    if (grasped >= HAUL_CONFIG.grasps) fallen.haul(HAUL);
    const share = fallen.phase === 'hauled' ? fallen.share : fallen.dripping || fallen.over ? 1 : 0;
    const pull = smoothstep(share, 0.12, 0.5);
    const reach = sits
      ? smoothstep(grasped, 0.1, HAUL_CONFIG.grasps)
      : 1 - smoothstep(share, 0.8, 1);
    const backs = smoothstep(share, 0.34, 0.8);
    const laughs = fallen.dripping && fallen.time < HAUL_CONFIG.laughs;
    helper.object.position.set(0, lerp(stand.y, back.y, backs), lerp(stand.z, back.z, backs));
    helping.step(dt, {
      ...{ horizontalSpeed: 0, grounded: true },
      helping: grasped > 0 || fallen.phase === 'hauled' || laughs ? { reach, pull, laughs } : null,
    });
    helper.applyPose(helping.pose);
    helper.feel(helping.expression, dt);
  }
}
