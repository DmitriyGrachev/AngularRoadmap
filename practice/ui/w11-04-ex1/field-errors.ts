/** Поле → что с ним не так, словами сервера. */
export type FieldErrors = Readonly<Record<string, readonly string[]>>;

/** Достаёт fieldErrors из отказа. Тело пришло извне: в нём может быть что угодно. Нечего взять — пустой объект. */
export function fieldErrorsOf(error: unknown): FieldErrors {
  return {}; // TODO
}
