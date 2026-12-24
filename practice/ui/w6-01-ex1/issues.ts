export interface Issue {
  id: string;
  title: string;
  status: 'OPEN' | 'IN_PROGRESS' | 'DONE';
}

export const ISSUES: readonly Issue[] = [
  { id: 'ISS-001', title: 'Не приходит письмо', status: 'OPEN' },
  { id: 'ISS-002', title: 'Кнопка «Сохранить» не отвечает', status: 'IN_PROGRESS' },
  { id: 'ISS-003', title: 'Фильтр забывает выбор', status: 'OPEN' },
  { id: 'ISS-004', title: 'Обновить справку', status: 'DONE' },
];
