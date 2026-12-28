import { existsSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { GESTURES } from '../../src/data/emotes';
import { createToneRamp } from '../../src/game/entities/celShading';
import { ASSET_GROUPS } from '../../src/studio/assets/asset';
import { STUDIO_ASSETS } from '../../src/studio/assets/catalogue';
import { ACTS } from '../../src/studio/motion/acts';
import { CASTS } from '../../src/studio/motion/casts';
import type { Kit } from '../../src/studio/stage/kit';
import { boxOf, factsOf } from '../../src/studio/stage/model';
import { createFakeAssets, createFakeMaterials } from './fakeAssets';

const kit: Kit = {
  textures: createFakeAssets(),
  materials: createFakeMaterials(),
  tones: createToneRamp(),
};

/** Reviews go by them, and so do addresses. */
const isPlain = (id: string): boolean => /^[A-Za-z0-9-]+$/.test(id);

describe('the assets of the studio', () => {
  it('have ids of their own, a group and a file that is there', () => {
    const ids = STUDIO_ASSETS.map(({ id }) => id);
    expect(ids.filter((id, index) => ids.indexOf(id) !== index)).toEqual([]);
    expect(ids.filter((id) => !isPlain(id))).toEqual([]);
    for (const { id: group } of ASSET_GROUPS)
      expect(
        STUDIO_ASSETS.some((asset) => asset.group === group),
        group,
      ).toBe(true);
    const missing = STUDIO_ASSETS.filter(({ source }) =>
      ['game/', ''].every((folder) => !existsSync(`src/${folder}${source}`)),
    );
    expect(missing.map(({ id, source }) => `${id}: ${source}`)).toEqual([]);
  });

  it('can all be made, seen and put away', () => {
    const wrong: string[] = [];
    for (const { id, make } of STUDIO_ASSETS) {
      const model = make(kit);
      model.step?.(1 / 60);
      const { triangles, size } = factsOf(model.object);
      const { min, max } = boxOf(model.object);
      const finite = [...min.toArray(), ...max.toArray()].every(Number.isFinite);
      if (triangles === 0 || !finite || size.length() > 60) wrong.push(id);
      model.dispose();
    }
    expect(wrong).toEqual([]);
  });
});

describe('the motions of the studio', () => {
  it('have ids of their own, and somebody to make them', () => {
    const ids = ACTS.map(({ id }) => id);
    expect(new Set(ids).size).toBe(ids.length);
    expect(ids.filter((id) => !isPlain(id))).toEqual([]);
    for (const { cast, lasts } of ACTS) {
      expect(CASTS[cast].length).toBeGreaterThan(0);
      expect(lasts).toBeGreaterThan(0);
    }
    for (const gesture of GESTURES) expect(ids).toContain(`tu-the-${gesture}`);
  });

  it('can all be made, by the first of their cast and the last, and stay on the stage', () => {
    const wrong: string[] = [];
    for (const { id, cast, lasts, make } of ACTS)
      for (const who of new Set([CASTS[cast][0]?.id ?? '', CASTS[cast].at(-1)?.id ?? ''])) {
        const model = make(kit, who);
        for (let time = 0; time < lasts; time += 0.1) model.step?.(0.1);
        const { min, max } = boxOf(model.object);
        const far = [...min.toArray(), ...max.toArray()].some((at) => !(Math.abs(at) < 6));
        if (far) wrong.push(`${id} (${who})`);
        model.dispose();
      }
    expect(wrong).toEqual([]);
  });
});
