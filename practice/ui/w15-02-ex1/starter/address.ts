import type { CanActivateFn, ParamMap, Params } from '@angular/router';

/** Как один параметр читают и как записывают. Параметр может повторяться, поэтому строк несколько. Пустой массив — не писать. */
export interface Field<T> {
  read(values: readonly string[]): T;
  write(value: T): readonly string[];
}

// TODO: пробелы по краям
export const text = (): Field<string> => ({
  read: ([value = '']) => value,
  write: value => [value],
});

/** Одно из перечисленных. Первое — обычное, в адрес его не пишут. */
export const oneOf = <const T extends string>(options: readonly T[]): Field<T> => ({
  read: () => options[0], // TODO
  write: value => [value], // TODO
});

/** Любые из перечисленных: без повторов и всегда в одном порядке. */
export const someOf = <const T extends string>(options: readonly T[]): Field<readonly T[]> => ({
  read: () => [], // TODO
  write: value => value, // TODO
});

/** Номер страницы: целое от 1 до 999999. Обычный — первый. */
export const page = (): Field<number> => ({
  read: ([value]) => Number(value), // TODO: в адресе может быть что угодно
  write: value => [String(value)], // TODO
});

export interface Address<T> {
  read(params: ParamMap): T;
  /** Только переданные поля. null убирает параметр: так записано обычное значение. */
  write(values: Partial<T>): Params;
}

// TODO: тип результата должен следовать из описания, а не быть unknown
export function address(fields: Record<string, Field<unknown>>): Address<Record<string, unknown>> {
  return {
    read: () => ({}), // TODO: у каждого поля свой params.getAll(имя)
    write: () => ({}), // TODO
  };
}

/** Одно состояние — один адрес: непонятное и лишнее в своих параметрах исправлено, чужие не тронуты. */
export const tidy = <T>(address: Address<T>): CanActivateFn => () => true; // TODO
