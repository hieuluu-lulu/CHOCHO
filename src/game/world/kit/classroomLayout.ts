/**
 * The classroom that one can go into, in its own coordinates: the origin is the middle of its
 * floor, the front with the door and the windows looks towards -Z, and the blackboard hangs on the
 * wall towards +X, which is where the pupils look. Heights are over the floor.
 */

/** Width of one classroom along the row, and depth of the row without its veranda. */
export const CLASSROOM = { width: 5.4, depth: 5.6 } as const;
/** The door stands beside the blackboard, the windows farther back; all of them in the front wall. */
export const CLASS_DOOR = { x: CLASSROOM.width / 2 - 1, width: 1.1, height: 2 } as const;
export const CLASS_WINDOW = { at: [0.35, -1.45], width: 1.15, height: 1.05, sill: 0.95 } as const;

/** Three rows of benches, and on either side of the aisle a desk for three. */
export const DESKS = {
  /** Where the middle of each bench is, from the one before the blackboard to the last. */
  rows: [-0.15, -1.2, -2.25],
  /** So far before its bench is the middle of a desk. */
  ahead: 0.42,
  /** From the middle of the aisle to that of a desk, and how long one is. */
  aside: 1.42,
  length: 1.98,
  depth: 0.42,
  /** Low enough that small feet stand on the floor, and that one sees them get up. */
  height: 0.44,
  seat: 0.19,
  bench: 0.24,
  /** From one child to the next. */
  pitch: 0.66,
} as const;

/** The blackboard: how far along the wall its middle is, and how high it hangs. */
export const BLACKBOARD = { z: 0.25, width: 2.7, height: 1.15, foot: 0.85 } as const;
/** The table of whoever teaches, in the corner away from the door. */
export const TEACHERS_TABLE = { x: 1.75, z: 1.95, width: 1.1, depth: 0.55, height: 0.72 } as const;

/** Where the children sit, row by row from the front, and in each of them from the door. */
export const CLASS_SEATS: readonly { readonly x: number; readonly z: number }[] =
  DESKS.rows.flatMap((x) =>
    [-1, 1].flatMap((side) =>
      [-1, 0, 1].map((place) => ({ x, z: side * DESKS.aside + place * DESKS.pitch })),
    ),
  );
