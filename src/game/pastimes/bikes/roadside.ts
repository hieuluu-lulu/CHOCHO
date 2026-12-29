import {
  courseOf,
  figureAt,
  gateAt,
  gatesOf,
  pointOn,
  type CourseId,
} from '../../../../shared/bikeCourses';
import type { CollisionWorld } from '../../physics/CollisionWorld';

/** Something that stands beside a course: where, on what, and how it is turned. */
export interface Mark {
  readonly x: number;
  readonly y: number;
  readonly z: number;
  readonly yaw: number;
}

/** A gate: a flag at either side of the way, and the middle between them. */
export interface GateMarks extends Mark {
  readonly gone: number;
  /** Half of the way from one flag to the other. */
  readonly half: number;
  readonly flags: readonly [left: Mark, right: Mark];
}

/** Everything that is put up along a course. */
export interface Roadside {
  /** The gates of one lap; the last one is the arch itself. */
  readonly gates: readonly GateMarks[];
  /** Bales of straw on the outer side of its bends. */
  readonly bales: readonly Mark[];
}

/** So far beside the edge of what can be ridden on stand flags, and bales. */
const BESIDE = { flag: 0.36, bale: 0.66 } as const;
/** A bend is one from so many radians in a meter on, and has a bale every so many meters. */
const BEND = { sharp: 0.075, every: 1.35, most: 26 } as const;
/** Whatever is higher over the land than this is a bridge, whose edge one does not stand beside. */
const DECK = 1.3;

/** Works out what stands beside a course, where the land leaves room for it. */
export function dressCourse(id: CourseId, world: CollisionWorld): Roadside {
  const course = courseOf(id);
  const at = { x: 0, z: 0, yaw: 0 };
  const heightAt = (x: number, z: number): number =>
    world.groundHeight(x, z, 0.1, world.terrainHeight(x, z) + DECK);
  const spot = (gone: number, aside: number): Mark => {
    pointOn(course, gone, aside, at);
    return { ...at, y: heightAt(at.x, at.z) };
  };
  /** Nothing is put through a hedge, into a ditch, or beside a bridge into the air. */
  const fits = (from: Mark, to: Mark): boolean =>
    Math.abs(from.y - to.y) < 0.35 &&
    world.isSegmentClear(from.x, from.z, to.x, to.z, 0.12, 0.4, 1.2);
  const count = gatesOf(course) / course.laps;
  const gates = Array.from({ length: count }, (_, index): GateMarks => {
    const gone = gateAt(course, index);
    const middle = spot(gone, 0);
    const room = figureAt(course, 'rooms', gone);
    const flag = (side: number): Mark => {
      for (const more of [BESIDE.flag, 0.2, 0.05]) {
        const mark = spot(gone, side * (room + more));
        if (fits(middle, mark)) return mark;
      }
      // Tied to the rail.
      return { ...spot(gone, side * room), y: middle.y };
    };
    return { ...middle, gone, half: room, flags: [flag(-1), flag(1)] };
  });
  const bales: Mark[] = [];
  let next = 6;
  for (let gone = 6; gone < course.lap - 6; gone += 0.25) {
    if (gone < next) continue;
    const [before, after] = [pointOn(course, gone - 1.2, 0, { x: 0, z: 0, yaw: 0 }), at];
    pointOn(course, gone + 1.2, 0, after);
    const bend = Math.atan2(Math.sin(after.yaw - before.yaw), Math.cos(after.yaw - before.yaw));
    if (Math.abs(bend) / 2.4 < BEND.sharp) continue;
    // Whoever turns to the left, for positive, is carried out to the right.
    const side = Math.sign(bend);
    const middle = spot(gone, 0);
    const bale = spot(gone, side * (figureAt(course, 'rooms', gone) + BESIDE.bale));
    const nearFlag = gates.some(({ flags }) =>
      flags.some((flag) => Math.hypot(flag.x - bale.x, flag.z - bale.z) < 0.75),
    );
    if (nearFlag || !fits(middle, bale)) continue;
    bales.push(bale);
    next = gone + BEND.every;
  }
  // Of too many, evenly spread, some are left out.
  const share = Math.max(bales.length / BEND.most, 1);
  return {
    gates,
    bales: bales.filter(
      (_, index) => Math.floor(index / share) !== Math.floor((index - 1) / share),
    ),
  };
}
