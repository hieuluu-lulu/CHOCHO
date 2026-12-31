import { Mesh, type Object3D } from 'three';
import { describe, expect, it } from 'vitest';
import type { AreaScene } from '../../src/scenes/AreaScene';
import { NeighborhoodScene, openNeighborhood } from '../../src/scenes/NeighborhoodScene';
import { atOnce } from '../../src/utils/Works';
import { actionsWith } from './actionsWith';
import { createFakeAssets } from './fakeAssets';

const DT = 1 / 60;

/** What there is to draw, however it was put together: how often there is a mesh of each name. */
function meshesOf(scene: AreaScene): Map<string, number> {
  const count = new Map<string, number>();
  const visit = (object: Object3D, path: string): void => {
    const name = `${path}/${object.name}`;
    if (object instanceof Mesh) count.set(name, (count.get(name) ?? 0) + 1);
    for (const child of object.children) visit(child, name);
  };
  visit(scene.scene, '');
  return new Map([...count].sort(([a], [b]) => a.localeCompare(b)));
}

describe('the hamlet opened bit by bit', () => {
  const whole = new NeighborhoodScene(createFakeAssets());
  const steps = openNeighborhood(createFakeAssets());
  const shares: number[] = [];
  let step = steps.next();
  while (!step.done) {
    shares.push(step.value);
    step = steps.next();
  }
  const opened = step.value;
  const atTitle = [...meshesOf(opened).values()].reduce((sum, many) => sum + many, 0);

  it('tells how far it is, and never goes back', () => {
    expect(shares.length).toBeGreaterThan(100);
    expect(shares).toEqual([...shares].sort((a, b) => a - b));
    expect(shares[0]).toBeLessThan(0.1);
    expect(shares.at(-1)).toBeLessThanOrEqual(1);
  });

  it('is the same world as the one that is built in one go, once all of it is made', () => {
    const all = meshesOf(whole);
    const sum = [...all.values()].reduce((total, many) => total + many, 0);
    expect(atTitle).toBeLessThan(sum);
    atOnce(opened.leftovers());
    expect(meshesOf(opened)).toEqual(all);
  });

  it('plays the same', () => {
    const [far, forward] = [actionsWith({}), actionsWith({ moveY: 1, sprint: true })];
    for (let tick = 0; tick < 20 / DT; tick += 1) {
      const actions = tick < 300 ? far : forward;
      whole.update(DT, actions);
      opened.update(DT, actions);
    }
    expect(opened.debugInfo()).toEqual(whole.debugInfo());
  });
});
