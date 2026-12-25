import { problemOf } from './problem';

/** Поле → что с ним не так, словами сервера. */
export type FieldErrors = Readonly<Record<string, readonly string[]>>;

/** Отказ не о полях — пустой объект. */
export const fieldErrorsOf = (error: unknown): FieldErrors => problemOf(error).fields;
