import type { Spot } from '../../navigation/Spot';
import type { Bounds } from '../../physics/CollisionWorld';
import type { Stand } from '../../pastimes/group/Stand';
import type { SchoolPlan } from '../../school/SchoolPlan';
import { CLASS_DOOR, CLASS_SEATS, CLASSROOM, DESKS } from '../kit/classroomLayout';
import { VERANDA_FLOOR, WALL } from '../kit/countryHouseFrame';
import { FACING } from '../neighborhood/layout';
import { CLASSROOMS, SCHOOL_DRUM, SCHOOL_GATE } from './civicLayout';

/** The name by which the classroom that one can go into is asked for. */
export const OPEN_CLASSROOM = 'classroom';

/** The middle of its floor, and the way its front looks. */
export const CLASSROOM_ORIGIN = {
  x: CLASSROOMS.x - (CLASSROOMS.open - (CLASSROOMS.rooms - 1) / 2) * CLASSROOM.width,
  z: CLASSROOMS.z,
  yaw: FACING.south,
} as const;

/** Where a spot of the classroom is in the village: it is turned round by half a circle. */
export const inClassroom = ({ x, z }: Spot): Spot => ({
  x: CLASSROOM_ORIGIN.x - x,
  z: CLASSROOM_ORIGIN.z - z,
});

/** Within its walls, out to the threshold. */
export const CLASSROOM_BOUNDS: Bounds = {
  minX: CLASSROOM_ORIGIN.x - CLASSROOM.width / 2 + WALL,
  maxX: CLASSROOM_ORIGIN.x + CLASSROOM.width / 2 - WALL,
  minZ: CLASSROOM_ORIGIN.z - CLASSROOM.depth / 2 + WALL,
  maxZ: CLASSROOM_ORIGIN.z + CLASSROOM.depth / 2,
};

const { north, south, east, west } = FACING;
const stand = (x: number, z: number, yaw: number): Stand => ({ x, z, yaw });
/** At a spot, looking at another one. */
const facing = (x: number, z: number, at: Spot): Stand =>
  stand(x, z, Math.atan2(x - at.x, z - at.z));
const within = (x: number, z: number, yaw: number): Stand => ({ ...inClassroom({ x, z }), yaw });

/** The first square of the hopscotch where they play it, and how large the squares are. */
export const HOPSCOTCH = { x: 129.4, z: -8.8 } as const;
/** The bench under the flame tree. */
export const READING_BENCH = { x: 123.4, z: -7.6 } as const;
/** Whoever beats the drum sits beside it. */
export const DRUM_STOOL = { x: 143.4, z: -13.7 } as const;

const RING = { x: 136.6, z: -1.7, radius: 1.15 } as const;
const MARBLES = { x: 129.1, z: -1.7 } as const;
const ROPE = { x: 125.4, z: -12.9, reach: 2.1 } as const;

/** Trường làng: who is where, in class and between the lessons. */
export const SCHOOL_PLAN: SchoolPlan = {
  room: {
    within: CLASSROOM_BOUNDS,
    floor: VERANDA_FLOOR,
    porch: inClassroom({ x: CLASS_DOOR.x, z: -CLASSROOM.depth / 2 - 0.7 }),
    entry: inClassroom({ x: CLASS_DOOR.x, z: -1.75 }),
    aisle: inClassroom({ x: 1.1, z: 0 }),
    seats: CLASS_SEATS.map(({ x, z }) => within(x, z, west)),
    seat: DESKS.seat,
  },
  yard: { minX: 119.4, maxX: 145.4, minZ: -17.4, maxZ: 1.4 },
  approaches: [
    { x: SCHOOL_GATE.x - 34, z: 5.2 },
    { x: SCHOOL_GATE.x + 30, z: 5.2 },
    // From the school itself nobody can be made out so far down the road.
    { x: SCHOOL_GATE.x - 86, z: 5.2 },
  ],
  gate: { x: SCHOOL_GATE.x, z: 3 },
  teacher: {
    board: within(2.12, 1.05, west),
    class: within(1.35, 0.35, east),
    porch: stand(132.2, -16.9, south),
    yard: stand(131.2, -3, south),
  },
  keeper: {
    stool: stand(DRUM_STOOL.x, DRUM_STOOL.z, south),
    seat: 0.45,
    drum: stand(SCHOOL_DRUM.x, SCHOOL_DRUM.z + 1.05, north),
    porch: stand(DRUM_STOOL.x, -16.9, south),
  },
  drill: {
    leader: stand(126.4, -7.9, north),
    rows: [
      stand(125.4, -10.2, south),
      stand(127.4, -10.2, south),
      stand(125.4, -12, south),
      stand(127.4, -12, south),
    ],
  },
  games: {
    rope: {
      turners: [stand(ROPE.x - ROPE.reach, ROPE.z, east), stand(ROPE.x + ROPE.reach, ROPE.z, west)],
      jumpers: [stand(ROPE.x - 0.42, ROPE.z, south), stand(ROPE.x + 0.42, ROPE.z, south)],
    },
    hopscotch: {
      start: HOPSCOTCH,
      size: 0.62,
      line: [0, 1, 2].map((place) =>
        stand(HOPSCOTCH.x + (place % 2) * 0.12, HOPSCOTCH.z - 1.15 - place * 0.72, south),
      ),
    },
    shuttle: [0, 1, 2].map((place) => {
      const angle = 0.5 + (place * Math.PI * 2) / 3;
      return stand(
        RING.x + Math.sin(angle) * RING.radius,
        RING.z + Math.cos(angle) * RING.radius,
        angle,
      );
    }),
    marbles: {
      hole: MARBLES,
      players: [facing(128.45, -1.7, MARBLES), facing(129.4, -2.3, MARBLES)],
    },
    chase: { x: 141.3, z: -8.7, radius: 2.1 },
    bench: {
      places: [-0.36, 0.36].map((aside) => stand(READING_BENCH.x + aside, READING_BENCH.z, south)),
      seat: 0.46,
    },
  },
};
