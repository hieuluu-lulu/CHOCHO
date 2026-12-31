import { describe, expect, it, vi } from 'vitest';
import { AT_ONCE, atOnce, between, Later, Works, type Steps } from '../../src/utils/Works';

describe('Later', () => {
  it('is made once, when it is first asked for', () => {
    const make = vi.fn(() => ({ name: 'a boat' }));
    const later = new Later(make);
    expect(later.ready).toBe(false);
    expect(make).not.toHaveBeenCalled();
    const made = later.get();
    expect(later.ready).toBe(true);
    expect(later.get()).toBe(made);
    expect(make).toHaveBeenCalledOnce();
  });

  it('is not taken for made when making it failed', () => {
    const make = vi
      .fn<() => string>()
      .mockImplementationOnce(() => {
        throw new Error('no wood');
      })
      .mockReturnValue('a boat');
    const later = new Later(make);
    expect(() => later.get()).toThrow('no wood');
    expect(later.ready).toBe(false);
    expect(later.get()).toBe('a boat');
  });
});

describe('Works', () => {
  /** Works that write down what they make. */
  function setup(waits = true) {
    const works = new Works(waits);
    const made: string[] = [];
    const maker = (name: string) => (): string => {
      made.push(name);
      return name;
    };
    return { works, made, maker };
  }

  it('makes what the opening needs first, in the order it was planned in, one at a step', () => {
    const { works, made, maker } = setup();
    works.later(maker('islet'));
    works.soon(maker('crew'));
    works.soon(maker('dogs'));
    expect(made).toEqual([]);

    const steps = works.opening();
    expect(steps.next()).toEqual({ done: false, value: 0.5 });
    expect(made).toEqual(['crew']);
    expect(steps.next()).toEqual({ done: false, value: 1 });
    expect(made).toEqual(['crew', 'dogs']);
    expect(steps.next().done).toBe(true);
    // What can wait does.
    expect(made).toEqual(['crew', 'dogs']);

    atOnce(works.leftovers());
    expect(made).toEqual(['crew', 'dogs', 'islet']);
  });

  it('makes at once what somebody needs before its turn, and not again when that comes', () => {
    const { works, made, maker } = setup();
    works.later(maker('pagoda'));
    const islet = works.later(maker('islet'));
    works.later(maker('school'));
    expect(islet.get()).toBe('islet');
    expect(made).toEqual(['islet']);
    atOnce(works.leftovers());
    expect(made).toEqual(['islet', 'pagoda', 'school']);
  });

  it('makes what is planned by something else that is being made', () => {
    const { works, made, maker } = setup();
    works.soon(() => {
      maker('stage')();
      works.soon(maker('puppets'));
      works.later(maker('fireworks'));
    });
    atOnce(works.opening());
    expect(made).toEqual(['stage', 'puppets']);
    atOnce(works.leftovers());
    expect(made).toEqual(['stage', 'puppets', 'fireworks']);
  });

  it('puts nothing off for whoever has nobody to share the work with', () => {
    const { works, made, maker } = setup(false);
    works.soon(maker('crew'));
    expect(works.later(maker('islet')).ready).toBe(true);
    expect(made).toEqual(['crew', 'islet']);
    expect([...works.opening(), ...works.leftovers()]).toEqual([]);
    expect(AT_ONCE.later(() => 1).ready).toBe(true);
  });
});

describe('between', () => {
  it('counts a part of the work as a part of the whole, and hands on what comes out', () => {
    function* steps(): Steps<string> {
      yield 0;
      yield 0.5;
      yield 1;
      return 'done';
    }
    const part = between(0.2, 0.6, steps());
    const shares: number[] = [];
    let step = part.next();
    while (!step.done) {
      shares.push(step.value);
      step = part.next();
    }
    [0.2, 0.4, 0.6].forEach((share, at) => {
      expect(shares[at]).toBeCloseTo(share);
    });
    expect(shares).toHaveLength(3);
    expect(step.value).toBe('done');
  });
});
