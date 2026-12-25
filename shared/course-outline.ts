import type { Curriculum, LessonMeta } from './domain';

export interface CourseWeek { number: number; title: string; description: string; minutes: number; lessons: LessonMeta[] }

export interface CourseStage { id: string; from: number; to: number; title: string; topics: string; result: string }

/** Three stages of the route. Together they cover every week once. */
export const courseStages: CourseStage[] = [
  {
    id: 'base', from: 1, to: 5, title: 'База с нуля',
    topics: 'HTML и CSS, язык JavaScript, работа со страницей, запросы к серверу, тесты, TypeScript.',
    result: 'список заявок с Java API без фреймворка и слой данных на TypeScript.',
  },
  {
    id: 'angular', from: 6, to: 13, title: 'Angular',
    topics: 'Компоненты, сервисы и DI, маршруты, HTTP и RxJS, формы, Material и Bootstrap, чтение чужого кода.',
    result: 'трекер заявок, собранный по этапам, и первая функция, сделанная по требованиям.',
  },
  {
    id: 'middle', from: 14, to: 19, title: 'Задачи Middle',
    topics: 'Нагрузка и доступность, состояние, живой экран, сложные формы, Spring Boot, сквозные тесты и выпуск.',
    result: 'собственная функция от таблицы в базе до браузера и защита решения.',
  },
];

export function courseWeeks(curriculum: Curriculum | null): CourseWeek[] {
  if (!curriculum) return [];
  const numbers = [...new Set(curriculum.lessons.map(lesson => lesson.week))].sort((a, b) => a - b);
  return numbers.map(number => {
    const meta = curriculum.weeks?.find(week => (week['number'] ?? week.week ?? week.id) === number);
    const lessons = curriculum.lessons.filter(lesson => lesson.week === number).sort((a, b) => a.order - b.order);
    return {
      number, title: meta?.title || `Неделя ${number}`,
      description: typeof meta?.['description'] === 'string' ? meta['description'] : '',
      minutes: lessons.reduce((total, lesson) => total + lesson.minutes, 0), lessons
    };
  });
}

export function formatHours(minutes: number): string {
  if (minutes % 60 !== 0) return `${minutes} мин`;
  const hours = minutes / 60, last = hours % 10, lastTwo = hours % 100;
  const ending = lastTwo >= 11 && lastTwo <= 14 ? 'часов' : last === 1 ? 'час' : last >= 2 && last <= 4 ? 'часа' : 'часов';
  return `${hours} ${ending}`;
}
