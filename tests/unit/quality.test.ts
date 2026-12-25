import { Box3, Fog, Frustum, Matrix4, Mesh, Vector3, type Object3D } from 'three';
import { describe, expect, it } from 'vitest';
import { DAY_CONFIG } from '../../src/data/day';
import { PALETTE } from '../../src/data/palette';
import { QUALITY_LEVELS, QUALITY_PRESETS, type QualityLevel } from '../../src/data/settings';
import { STORY_FLAGS, type StoryFlag } from '../../src/data/storyFlags';
import { BODY_ORDER, CONTOUR_ORDER } from '../../src/game/entities/celShading';
import { ProgressSystem } from '../../src/game/systems/ProgressSystem';
import { LAND, NEIGHBORHOOD_BOUNDS } from '../../src/game/world/neighborhood/layout';
import { Sky } from '../../src/game/world/Sky';
import { NeighborhoodScene } from '../../src/scenes/NeighborhoodScene';
import { actionsWith } from './actionsWith';
import { createFakeAssets } from './fakeAssets';

const DT = 1 / 60;

function setup(flags: readonly StoryFlag[] = [], time = 0) {
  const progress = new ProgressSystem();
  for (const flag of flags) progress.mark(flag);
  progress.clock.restore({ day: 1, time });
  const scene = new NeighborhoodScene(createFakeAssets(), { progress });
  scene.resize(16 / 9);
  scene.present('play');
  const run = (seconds: number): void => {
    for (let i = 0; i < Math.round(seconds / DT); i += 1) scene.update(DT, actionsWith({}));
    scene.interpolate(1);
  };
  const draw = (level: QualityLevel): void => {
    scene.setQuality(QUALITY_PRESETS[level]);
    scene.interpolate(1);
  };
  const named = (name: string): Object3D => {
    const found = scene.scene.getObjectByName(name);
    if (!found) throw new Error(`No ${name}`);
    return found;
  };
  /** What is not left out: neither it nor anything it belongs to is hidden. */
  const drawn = (): Mesh[] => {
    const meshes: Mesh[] = [];
    scene.scene.traverseVisible((object) => {
      if (object instanceof Mesh) meshes.push(object as Mesh);
    });
    return meshes;
  };
  return { scene, run, draw, named, drawn };
}

describe('the levels of quality', () => {
  it('each show at least as much as the one below', () => {
    const presets = QUALITY_LEVELS.map((level) => QUALITY_PRESETS[level]);
    presets.slice(1).forEach((preset, index) => {
      const below = presets[index];
      if (!below) throw new Error('No level below');
      expect(preset.pixelRatio).toBeGreaterThanOrEqual(below.pixelRatio);
      expect(preset.shadowMapSize).toBeGreaterThanOrEqual(below.shadowMapSize);
      expect(preset.viewDistance).toBeGreaterThan(below.viewDistance);
      expect(preset.outlineDistance).toBeGreaterThan(below.outlineDistance);
      expect(preset.grass).toBeGreaterThan(below.grass);
    });
    expect(QUALITY_PRESETS.high.grass).toBe(1);
  });

  it('leave out more of the hamlet the lower they are', () => {
    const { scene, run, draw, drawn } = setup();
    run(DT);
    const counts = QUALITY_LEVELS.map((level) => {
      draw(level);
      return drawn().length;
    });
    expect([...counts].sort((a, b) => a - b)).toEqual(counts);
    expect(counts[0]).toBeLessThan((counts[2] ?? 0) * 0.9);
    scene.dispose();
  });

  it('hide whatever they leave out in the haze, whose colour is that of the horizon', () => {
    const { scene, run, draw } = setup();
    run(DT);
    const { fog } = scene.scene;
    if (!(fog instanceof Fog)) throw new Error('No haze');
    for (const level of QUALITY_LEVELS) {
      draw(level);
      expect(fog.far, level).toBeLessThan(QUALITY_PRESETS[level].viewDistance);
      expect(fog.near, level).toBeLessThan(fog.far / 2);
      // The land goes on for longer than that, wherever the player stands.
      expect(NEIGHBORHOOD_BOUNDS.minX - LAND.minX).toBeGreaterThan(fog.far);
      expect(LAND.maxX - NEIGHBORHOOD_BOUNDS.maxX).toBeGreaterThan(fog.far);
      expect(NEIGHBORHOOD_BOUNDS.minZ - LAND.minZ).toBeGreaterThan(fog.far);
      expect(LAND.maxZ - NEIGHBORHOOD_BOUNDS.maxZ).toBeGreaterThan(fog.far);
    }
    expect(`#${fog.color.getHexString()}`).toBe(PALETTE.skyHorizon.toLowerCase());
    scene.dispose();
  });

  it('draw outlines only where they can be made out, and nobody who is out of sight', () => {
    const { scene, run, draw, named, drawn } = setup();
    run(DT);
    const { camera } = scene;
    camera.updateMatrixWorld();
    const frustum = new Frustum().setFromProjectionMatrix(
      new Matrix4().multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse),
    );
    for (const level of QUALITY_LEVELS) {
      draw(level);
      const { outlineDistance } = QUALITY_PRESETS[level];
      const people = named('villagers').children.filter(({ visible }) => visible);
      expect(people.length).toBeLessThan(named('villagers').children.length);
      const shown = drawn();
      for (const person of [...people, ...named('dogs').children.filter((dog) => dog.visible)]) {
        const at = person.position.clone().add(new Vector3(0, 0.5, 0));
        const near = person.position.distanceTo(camera.position) < outlineDistance;
        const contour = shown.some(({ name }) => name === `${person.name}-contour`);
        expect(contour, `${person.name} at ${level}`).toBe(near);
        expect(frustum.planes.every((plane) => plane.distanceToPoint(at) > -2)).toBe(true);
      }
    }
    scene.dispose();
  });
});

describe('the sky', () => {
  it('goes with the player, behind everything, and fills only what the scenery leaves', () => {
    const sky = new Sky(() => 0.5);
    sky.pose(3, { x: 86, z: -32 });
    expect(sky.object.position).toMatchObject({ x: 86, y: 0, z: -32 });
    const [dome, clouds] = sky.object.children;
    // Painted once the clouds and the houses are there, so that nothing is drawn twice; and before
    // the lines around people and dogs, which leave no depth and would be painted over.
    expect(dome?.renderOrder).toBeGreaterThan(clouds?.renderOrder ?? Infinity);
    expect(dome?.renderOrder).toBeLessThan(CONTOUR_ORDER);
    expect(CONTOUR_ORDER).toBeLessThan(BODY_ORDER);
    expect(clouds?.rotation.y).toBeGreaterThan(0);
  });

  it('lies beyond the farthest view, and within what the camera sees', () => {
    const { scene, named } = setup();
    const [dome] = named('sky').children;
    if (!(dome instanceof Mesh)) throw new Error('No dome');
    const radius = new Box3().setFromObject(dome).max.y;
    expect(radius).toBeGreaterThan(
      Math.max(...QUALITY_LEVELS.map((level) => QUALITY_PRESETS[level].viewDistance)),
    );
    // The camera stands some way off from whoever the sky goes with.
    expect(radius + 15).toBeLessThan(scene.camera.far);
    scene.dispose();
  });
});

describe('the evening', () => {
  it('colours sky, haze and light, and stays as long as the list is complete', () => {
    const day = setup();
    day.run(1);
    const listed = STORY_FLAGS.slice(0, STORY_FLAGS.indexOf('list-complete') + 1);
    const evening = setup(listed, DAY_CONFIG.held[1]);
    evening.run(1);
    const colours = ({ scene, named }: ReturnType<typeof setup>): string[] => {
      const { fog } = scene.scene;
      if (!(fog instanceof Fog)) throw new Error('No haze');
      const [dome] = named('sky').children;
      if (!(dome instanceof Mesh)) throw new Error('No dome');
      const colors = (dome as Mesh).geometry.getAttribute('color');
      return [
        fog.color.getHexString(),
        [colors.getX(0), colors.getY(0), colors.getZ(0)].map((c) => c.toFixed(3)).join(),
      ];
    };
    const [dayHaze, dayZenith] = colours(day);
    const [haze, zenith] = colours(evening);
    expect(dayHaze).toBe(PALETTE.skyHorizon.slice(1).toLowerCase());
    expect(haze).toBe(PALETTE.duskHorizon.slice(1).toLowerCase());
    expect(zenith).not.toBe(dayZenith);
    day.scene.dispose();
    evening.scene.dispose();
  });
});
