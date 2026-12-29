import { Bone, Color, SkinnedMesh, type BufferAttribute } from 'three';
import { describe, expect, it, vi } from 'vitest';
import { FACE_LOOKS, type FaceLook } from '../../src/data/faceLooks';
import { FIGURE_LOOKS, type FigureLook, type FigureLookId } from '../../src/data/figureLooks';
import { OUTFITS } from '../../src/data/outfits';
import { SPEAKER_IDS, SPEAKER_LOOKS } from '../../src/data/story';
import { createToneRamp } from '../../src/game/entities/celShading';
import { Figure } from '../../src/game/entities/Figure/Figure';
import {
  createFigureGeometry,
  FIGURE_BONES,
  FIGURE_RIG,
} from '../../src/game/entities/Figure/figureModel';
import { PlayerAnimator } from '../../src/game/entities/Player/PlayerAnimator';
import { Villager } from '../../src/game/entities/Villager/Villager';
import { VillagersView } from '../../src/game/entities/Villager/VillagersView';

const LOOKS = Object.keys(FIGURE_LOOKS) as FigureLookId[];
const look = (id: FigureLookId): FigureLook => FIGURE_LOOKS[id];

function meshesOf(figure: Figure): SkinnedMesh[] {
  const meshes: SkinnedMesh[] = [];
  figure.object.traverse((child) => {
    if (child instanceof SkinnedMesh) meshes.push(child as SkinnedMesh);
  });
  return meshes;
}

/** Whether any vertex of a geometry has exactly this colour. */
function hasColor(colors: BufferAttribute, hex: string): boolean {
  const { r, g, b } = new Color(hex);
  for (let i = 0; i < colors.count; i += 1) {
    const near =
      Math.abs(colors.getX(i) - r) + Math.abs(colors.getY(i) - g) + Math.abs(colors.getZ(i) - b);
    if (near < 1e-4) return true;
  }
  return false;
}

describe.each(LOOKS)('the figure of %s', (id) => {
  it('is one mesh on eleven bones, every vertex bound to exactly one of them', () => {
    const root = FIGURE_BONES.indexOf('body');
    const { geometry } = createFigureGeometry(look(id));
    const index = geometry.getAttribute('skinIndex');
    const weight = geometry.getAttribute('skinWeight');
    expect(index.count).toBe(geometry.getAttribute('position').count);
    const used = new Set<number>();
    for (let i = 0; i < index.count; i += 1) {
      used.add(index.getX(i));
      expect(weight.getX(i)).toBe(1);
      expect(weight.getY(i) + weight.getZ(i) + weight.getW(i)).toBe(0);
    }
    // Every bone but the root, which only moves the others, carries something; and no vertex
    // hangs on a bone there is not.
    expect([...used].sort((a, b) => a - b)).toEqual(
      FIGURE_BONES.map((_, bone) => bone).filter((bone) => bone !== root),
    );
    expect(Object.keys(FIGURE_RIG)).toEqual([...FIGURE_BONES]);
    geometry.dispose();
  });

  it('keeps nothing in memory that is not drawn: eight people stand about in the hamlet', () => {
    const figure = new Figure('somebody', look(id));
    const [contour, body] = meshesOf(figure).map((mesh) => mesh.geometry);
    expect(Object.keys(body?.attributes ?? {}).sort()).toEqual(
      ['color', 'normal', 'position', 'skinIndex', 'skinWeight'].sort(),
    );
    // The line around them shares what binds it to the bones, and is of one colour.
    expect(Object.keys(contour?.attributes ?? {}).sort()).toEqual(
      ['position', 'skinIndex', 'skinWeight'].sort(),
    );
    expect(contour?.getAttribute('skinIndex')).toBe(body?.getAttribute('skinIndex'));
    expect(contour?.getAttribute('skinWeight')).toBe(body?.getAttribute('skinWeight'));
    figure.dispose();
  });

  it('stays within what a person may cost: two draw calls and some ten thousand triangles', () => {
    const figure = new Figure('somebody', look(id));
    const meshes = meshesOf(figure);
    expect(meshes.map((mesh) => mesh.name)).toEqual(['somebody-contour', 'somebody-body']);
    expect(meshes.map((mesh) => mesh.castShadow)).toEqual([false, true]);
    for (const mesh of meshes) {
      expect(mesh).toBeInstanceOf(SkinnedMesh);
      expect(mesh.skeleton.bones).toHaveLength(FIGURE_BONES.length);
      const { index } = mesh.geometry;
      const triangles = (index?.count ?? mesh.geometry.getAttribute('position').count) / 3;
      // Rounded all over, which is what keeps people from looking assembled from blocks: about
      // ten thousand triangles each, the player's included, and a face that moves. There are four
      // of them at most.
      expect(triangles).toBeGreaterThan(500);
      expect(triangles).toBeLessThan(11_500);
    }
    figure.dispose();
  });

  it('stands on the ground, as tall as its look says, facing -Z', () => {
    const figure = new Figure('somebody', look(id));
    figure.applyPose(new PlayerAnimator().pose);
    figure.object.updateMatrixWorld(true);
    const { geometry } = createFigureGeometry(look(id));
    geometry.computeBoundingBox();
    const box = geometry.boundingBox;
    expect(box?.min.y).toBeGreaterThan(-0.02);
    expect(box?.min.y).toBeLessThan(0.05);
    // A child of the village is about 1.3 m under the hat; nobody is a giant.
    const tall = (box?.max.y ?? 0) * look(id).scale;
    expect(tall).toBeGreaterThan(1.05);
    expect(tall).toBeLessThan(1.95);
    // Left and right are alike, give or take a tuft of hair.
    expect(Math.abs((box?.min.x ?? 0) + (box?.max.x ?? 0))).toBeLessThan(0.12);
    geometry.dispose();
    figure.dispose();
  });
});

describe('people', () => {
  it('differ from each other at a glance: size, hair and the colours they wear', () => {
    const [ti, na, bacTu, player] = [look('ti'), look('na'), look('bacTu'), look('player')];
    expect(new Set([ti.hair, na.hair, player.hair]).size).toBe(3);
    expect(new Set([ti, na, bacTu, player].map(({ colors }) => colors.shirt)).size).toBe(4);
    // The shopkeeper is a grown-up: taller, with a smaller head on his shoulders.
    expect(bacTu.scale).toBeGreaterThan(ti.scale + 0.15);
    expect(bacTu.headScale).toBeLessThan(1);
    expect([bacTu.face.beard !== 'none', bacTu.trousers, bacTu.apron !== null]).toEqual([
      true,
      true,
      true,
    ]);
    expect([player.hat, ti.hat, na.hat, bacTu.hat]).toEqual(['leaf', 'none', 'none', 'none']);
    for (const id of SPEAKER_IDS) expect(LOOKS).toContain(SPEAKER_LOOKS[id]);
  });

  it('have a face of their own each, different from any other in more than one feature', () => {
    const faces = Object.entries<FaceLook>(FACE_LOOKS);
    expect(faces).toHaveLength(LOOKS.length);
    expect(new Set(LOOKS.map((id) => look(id).face)).size).toBe(LOOKS.length);
    const features = ({ head, jaw, ears, eyes, brows, nose, mouth, beard, marks }: FaceLook) => [
      `${String(head.width)}×${String(head.height)}`,
      jaw,
      ears,
      `${eyes.kind} ${String(eyes.size)}`,
      `${String(brows.thick)} ${String(brows.tilt)}`,
      `${nose.kind} ${String(nose.size)}`,
      mouth,
      beard,
      marks.join(),
    ];
    for (const [index, [one, a]] of faces.entries())
      for (const [other, b] of faces.slice(index + 1)) {
        const theirs = features(b);
        const apart = features(a).filter((feature, at) => feature !== theirs[at]);
        expect(apart.length, `${one} and ${other}`).toBeGreaterThanOrEqual(5);
      }
  });

  it('wear what they are dyed in, and their own clothes again afterwards', () => {
    const figure = new Figure('player', look('player'));
    const [, body] = meshesOf(figure);
    const colors = body?.geometry.getAttribute('color') as BufferAttribute;
    const own = look('player').colors;
    const festival = OUTFITS.find(({ id }) => id === 'festival')?.colors;
    if (!festival) throw new Error('No festival outfit');
    expect(hasColor(colors, own.shirt)).toBe(true);
    figure.dye(festival);
    expect(hasColor(colors, festival.shirt)).toBe(true);
    expect(hasColor(colors, own.shirt)).toBe(false);
    // Skin and hair are nobody's to dye.
    expect(hasColor(colors, own.skin)).toBe(true);
    figure.dye({});
    expect(hasColor(colors, own.shirt)).toBe(true);
    figure.dispose();
  });

  it('go barefoot on the foot whose sandal is gone', () => {
    const figure = new Figure('player', look('player'));
    const [, body] = meshesOf(figure);
    const colors = body?.geometry.getAttribute('color') as BufferAttribute;
    const { sandal } = look('player').colors;
    expect(hasColor(colors, sandal)).toBe(true);
    const places = body?.geometry.getAttribute('position') as BufferAttribute;
    const worn = Float32Array.from(places.array);
    figure.setSandals(1);
    // The sandal that was thrown is no longer on the foot.
    expect(Array.from(places.array)).not.toEqual(Array.from(worn));
    figure.setSandals(0);
    figure.setSandals(2);
    expect(Array.from(places.array)).toEqual(Array.from(worn));
    figure.dispose();
  });

  it('share a shading ramp when given one, and leave it to its owner', () => {
    const tones = createToneRamp();
    const shared = vi.spyOn(tones, 'dispose');
    const figure = new Figure('ti', look('ti'), tones);
    figure.dispose();
    expect(shared).not.toHaveBeenCalled();
    tones.dispose();
  });
});

describe('the people of an area, as they are shown', () => {
  const TI = { id: 'ti', x: 3, z: -4, facing: 0.5, solid: true } as const;
  const BAC_TU = { id: 'bac-tu', x: 8, y: 0.25, z: -4, facing: 0, solid: false } as const;

  function showing() {
    const tones = createToneRamp();
    const villagers = [new Villager(TI), new Villager(BAC_TU)];
    const view = new VillagersView(villagers, tones);
    return { view, villagers, tones };
  }

  it('stand where they are placed, on what they stand on, and turn as the simulation says', () => {
    const { view, villagers, tones } = showing();
    view.interpolate(1);
    const [ti, bacTu] = view.object.children;
    expect(ti?.name).toBe('villager-ti');
    expect(ti?.position.toArray()).toEqual([3, 0, -4]);
    expect(bacTu?.position.toArray()).toEqual([8, 0.25, -4]);
    expect(ti?.rotation.y).toBeCloseTo(0.5);
    // Somebody comes up on Tí's left: the head goes first.
    for (let i = 0; i < 30; i += 1) villagers[0]?.update(1 / 60, { x: 0, y: 0, z: -4 });
    view.step(0.5);
    view.interpolate(1);
    expect(ti?.rotation.y).toBeGreaterThan(0.5);
    const head = ti?.getObjectByName('villager-ti-head');
    expect(head).toBeInstanceOf(Bone);
    expect(head?.rotation.y).toBeGreaterThan(0.05);
    view.dispose();
    tones.dispose();
  });

  it('wave when they greet somebody', () => {
    const { view, tones } = showing();
    const arm = view.object.getObjectByName('villager-bac-tu-right-arm');
    view.step(0.3);
    view.interpolate(1);
    // A wave goes out to the side, where the hand is seen.
    const resting = arm?.rotation.z ?? 0;
    view.greet('bac-tu');
    view.step(0.35);
    view.interpolate(1);
    expect(Math.abs((arm?.rotation.z ?? 0) - resting)).toBeGreaterThan(1);
    // Nobody else waves along, and a name nobody has is no reason to fall over.
    const other = view.object.getObjectByName('villager-ti-right-arm');
    expect(Math.abs(other?.rotation.z ?? 0)).toBeLessThan(0.4);
    view.greet('na');
    view.dispose();
    tones.dispose();
  });
});
