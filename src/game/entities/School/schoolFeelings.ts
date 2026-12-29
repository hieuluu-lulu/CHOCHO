import type { ExpressionId } from '../../../data/expressions';
import { SCHOOL } from '../../../data/school';
import type { School } from '../../school/School';

/** In the last row somebody always nods off over their notebook. */
export const SLEEPYHEAD = 13;
/** A shot at marbles takes one eye, and a kick the whole face. */
const AIMS = 0.2;

/** What is to be read in the faces of the school: the pupils first, then the teacher and the keeper. */
export function schoolFeeling(school: School, index: number): ExpressionId {
  const { pupils } = SCHOOL;
  if (index === pupils.length) return teacherFeels(school);
  if (index > pupils.length) return school.keeper.walker.mood === 'beat' ? 'determined' : 'happy';
  const walker = school.pupils[index];
  if (!walker) return 'calm';
  if (school.waveOf(index) > AIMS) return 'happy';
  switch (walker.mood) {
    case 'lesson':
      return pupilInClass(school, index);
    case 'drill':
      return 'determined';
    case 'rope':
    case 'hop':
      return (index + Math.floor(school.clock / 2.7)) % 3 === 0 ? 'laughing' : 'happy';
    case 'shuttle':
      return 'eager';
    case 'marbles':
      return 'focused';
    case 'chase': {
      const it = school.chase.it === school.roleOf(index);
      if (it && school.chase.counting) return 'serene';
      return it ? 'eager' : 'laughing';
    }
    case 'read':
      return school.roleOf(index) === 0 ? 'chatting' : 'curious';
    case 'running':
      return 'eager';
    case 'idle':
      return 'happy';
  }
}

function pupilInClass(school: School, index: number): ExpressionId {
  if (school.joy < Infinity) return 'laughing';
  const { classwork, teacher, seated } = school;
  if (classwork.greeting < Infinity || teacher.mood !== 'teach') return 'happy';
  const asked = seated[classwork.asked(seated.length)]?.who === index;
  switch (classwork.stage.what) {
    case 'write':
      return index === SLEEPYHEAD ? 'asleep' : 'focused';
    case 'read':
      return 'chatting';
    case 'ask':
      return 'eager';
    case 'answer':
      return asked ? 'chatting' : 'curious';
    case 'clap':
      return asked ? 'embarrassed' : 'happy';
  }
}

function teacherFeels({ teacher, classwork }: School): ExpressionId {
  switch (teacher.mood) {
    case 'teach':
      if (classwork.greeting < Infinity) return 'happy';
      return classwork.stage.what === 'write'
        ? 'busy'
        : classwork.stage.what === 'clap'
          ? 'happy'
          : 'chatting';
    case 'scold':
      return 'scolding';
    case 'farewell':
      return 'happy';
    case 'watch':
    case 'idle':
    case 'running':
      return 'calm';
  }
}
