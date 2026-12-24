export interface Point {
  name: string;
  count: number;
}

export const WEEK: readonly Point[] = [
  { name: 'Пн', count: 4 }, { name: 'Вт', count: 7 }, { name: 'Ср', count: 3 }, { name: 'Чт', count: 9 }, { name: 'Пт', count: 5 },
];

export const MONTH: readonly Point[] = [
  { name: '1–7', count: 21 }, { name: '8–14', count: 34 }, { name: '15–21', count: 28 }, { name: '22–28', count: 40 },
];
