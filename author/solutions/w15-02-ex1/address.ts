import { inject } from '@angular/core';
import { type CanActivateFn, type ParamMap, type Params, Router } from '@angular/router';

/** Как один параметр читают и как записывают. Параметр может повторяться, поэтому строк несколько. Пустой массив — не писать. */
export interface Field<T> {
  read(values: readonly string[]): T;
  write(value: T): readonly string[];
}

export const text = (): Field<string> => ({
  read: ([value = '']) => value.trim(),
  write: value => value.trim() ? [value.trim()] : [],
});

/** Одно из перечисленных. Первое — обычное, в адрес его не пишут. */
export const oneOf = <const T extends string>(options: readonly T[]): Field<T> => ({
  read: ([value]) => options.find(option => option === value) ?? options[0],
  write: value => value === options[0] ? [] : [value],
});

/** Любые из перечисленных: без повторов и всегда в одном порядке. */
export const someOf = <const T extends string>(options: readonly T[]): Field<readonly T[]> => ({
  read: values => options.filter(option => values.includes(option)),
  write: value => options.filter(option => value.includes(option)),
});

/** Номер страницы: целое от 1 до 999999. Обычный — первый. */
export const page = (): Field<number> => ({
  read: ([value = '']) => /^[1-9]\d{0,5}$/.test(value) ? Number(value) : 1,
  write: value => value > 1 ? [String(value)] : [],
});

type ValuesOf<F> = { readonly [K in keyof F]: F[K] extends Field<infer T> ? T : never };

export interface Address<T> {
  read(params: ParamMap): T;
  /** Только переданные поля. null убирает параметр: так записано обычное значение. */
  write(values: Partial<T>): Params;
}

export function address<F extends Record<string, Field<unknown>>>(fields: F): Address<ValuesOf<F>> {
  return {
    read: params => Object.fromEntries(Object.entries(fields).map(([name, field]) => [name, field.read(params.getAll(name))])) as ValuesOf<F>,
    write: values => Object.fromEntries(Object.entries(values).map(([name, value]) => {
      const written = fields[name].write(value);
      return [name, written.length ? written : null];
    })),
  };
}

/** Одно состояние — один адрес: непонятное и лишнее в своих параметрах исправлено, чужие не тронуты. */
export const tidy = <T>(address: Address<T>): CanActivateFn => (route, state) => {
  const tree = inject(Router).parseUrl(state.url);
  let changed = false;
  for (const [name, values] of Object.entries(address.write(address.read(route.queryParamMap)))) {
    if (String(values ?? []) === String(route.queryParamMap.getAll(name))) continue;
    changed = true;
    if (values) tree.queryParams[name] = values; else delete tree.queryParams[name];
  }
  return changed ? tree : true;
};
