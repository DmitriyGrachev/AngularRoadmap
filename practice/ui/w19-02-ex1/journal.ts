// Готовый файл: журнал за месяц, три тысячи записей, от новых к старым. Сервер отдаёт его целиком.
export interface Entry {
  readonly id: number;
  /** Время UTC, например 2026-03-31T14:52:08.000Z. */
  readonly at: string;
  readonly who: string;
  readonly action: string;
  readonly object: string;
}

const PEOPLE = ['Ольга Серова', 'Иван Мельник', 'Анна Климова', 'Пётр Дорохов', 'Мария Левченко', 'Олег Титов', 'Дарья Ким'];
const TITLES = ['Не печатает принтер в бухгалтерии', 'Зависает страница со ста заявками', 'Письма приходят дважды', 'Нет доступа к общей папке после отпуска, а отчёт нужен сегодня до обеда', 'Мигает экран'];
const ACTIONS = ['Вход', 'Создание заявки', 'Смена статуса', 'Смена срочности', 'Правка описания', 'Отказ во входе', 'Выгрузка в файл'];

/** Одинаковые «случайные» числа при каждом запуске: иначе измерения не сравнить. */
function numbers(seed: number): (limit: number) => number {
  let state = seed;
  return limit => {
    state = (state * 48271) % 2147483647;
    return state % limit;
  };
}

function writeJournal(count: number): Entry[] {
  const next = numbers(42), entries: Entry[] = [];
  let time = Date.UTC(2026, 2, 31, 18, 0, 0);
  for (let id = count; id > 0; id--) {
    time -= (20 + next(1700)) * 1000;
    const action = ACTIONS[next(ACTIONS.length)];
    const object = action === 'Вход' || action === 'Отказ во входе' ? `10.0.${next(4)}.${1 + next(250)}`
      : action === 'Выгрузка в файл' ? `issues-${1 + next(28)}.csv`
      : `ISS-${String(1 + next(400)).padStart(3, '0')} «${TITLES[next(TITLES.length)]}»`;
    entries.push({ id, at: new Date(time).toISOString(), who: PEOPLE[next(PEOPLE.length)], action, object });
  }
  return entries;
}

export const journal: readonly Entry[] = writeJournal(3000);
