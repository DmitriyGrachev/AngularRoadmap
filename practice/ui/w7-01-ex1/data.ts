export interface Issue {
  id: string;
  title: string;
  open: boolean;
}

export interface Person {
  id: string;
  name: string;
  tasks: number;
}

export const ISSUES: readonly Issue[] = [
  { id: 'ISS-001', title: 'Не приходит письмо', open: true },
  { id: 'ISS-002', title: 'Обновить справку', open: false },
  { id: 'ISS-003', title: 'Фильтр забывает выбор', open: true },
];

export const PEOPLE: readonly Person[] = [
  { id: 'p1', name: 'Анна', tasks: 4 },
  { id: 'p2', name: 'Борис', tasks: 1 },
];
