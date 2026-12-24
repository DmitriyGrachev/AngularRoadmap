export interface Issue {
  id: string;
  title: string;
  open: boolean;
  hours: number;
}

export const ISSUES: readonly Issue[] = [
  { id: 'ISS-001', title: 'Не приходит письмо', open: true, hours: 12 },
  { id: 'ISS-002', title: 'Ёлка на главной странице', open: false, hours: 3 },
  { id: 'ISS-003', title: 'Долго открывается отчёт', open: true, hours: 9 },
  { id: 'ISS-004', title: 'Фильтр забывает выбор', open: true, hours: 100 },
  { id: 'ISS-005', title: 'Обновить справку', open: false, hours: 2 },
];
