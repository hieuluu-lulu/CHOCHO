import { SCHOOL, SCHOOL_BELLS, type SchoolTime } from '../../data/school';
import type { Stand } from '../pastimes/group/Stand';
import type { SchoolPlan } from './SchoolPlan';

/** What the children play between the lessons, and that they sit in class or do gymnastics. */
export type PupilMood =
  'lesson' | 'drill' | 'rope' | 'hop' | 'shuttle' | 'marbles' | 'chase' | 'read';

/** What somebody has to do, and where. */
export interface Duty {
  readonly mood: PupilMood;
  /** Which of those they are who do it together. */
  readonly role: number;
  readonly stand: Stand;
}

/** Everything there is to play at a school: as many places as there are pupils. */
export function placesToPlay({ games }: SchoolPlan): readonly Duty[] {
  const { rope, hopscotch, shuttle, marbles, chase, bench } = games;
  const all = (mood: PupilMood, stands: readonly Stand[]): Duty[] =>
    stands.map((stand, role) => ({ mood, role, stand }));
  const { x, z, radius } = chase;
  return [
    ...all('rope', [...rope.turners, ...rope.jumpers]),
    ...all('hop', hopscotch.line),
    ...all('shuttle', shuttle),
    ...all('marbles', marbles.players),
    ...all('chase', [
      { x, z: z - radius, yaw: Math.PI },
      { x, z: z + radius, yaw: 0 },
    ]),
    ...all('read', bench.places),
  ];
}

const LESSON_BELLS = SCHOOL_BELLS.flatMap(({ part }, bell) => (part === 'lesson' ? [bell] : []));

/**
 * Who does what at school, by the time of day alone: whoever plays with friends sees the same. In
 * every break each of them plays something else, and in every lesson others have gymnastics.
 */
export class Roster {
  readonly #plan: SchoolPlan;
  readonly #places: readonly Duty[];
  readonly #count = SCHOOL.pupils.length;

  constructor(plan: SchoolPlan) {
    this.#plan = plan;
    this.#places = placesToPlay(plan);
  }

  /** At a break that began with a bell. */
  play(index: number, bell: number): Duty {
    const duty = this.#places[this.#placeOf(index, bell)];
    if (!duty) throw new Error('There are more pupils than places to play');
    return duty;
  }

  inClass(index: number): Duty {
    const stand = this.#plan.room.seats[index];
    if (!stand) throw new Error('There are more pupils than seats');
    return { mood: 'lesson', role: index, stand };
  }

  at(index: number, { part, bell, since, left }: SchoolTime): Duty {
    if (part !== 'lesson') return this.play(index, bell);
    const { count, after, before } = SCHOOL.drill;
    const lesson = LESSON_BELLS.indexOf(bell);
    const role = (index - lesson * count + this.#count * count) % this.#count;
    const { leader, rows } = this.#plan.drill;
    const stand = role === 0 ? leader : rows[role - 1];
    const drills = role < count && since >= after && left > before;
    return drills && stand ? { mood: 'drill', role, stand } : this.inClass(index);
  }

  /** When somebody sets off for home: those who have played together leave together. */
  leavesAt(index: number): number {
    const { from, to } = SCHOOL.homeward;
    const last = SCHOOL_BELLS.findIndex(({ part }) => part === 'out');
    return from + ((to - from) * this.#placeOf(index, last)) / Math.max(this.#count - 1, 1);
  }

  #placeOf(index: number, bell: number): number {
    return (index + bell * 5) % this.#places.length;
  }
}
