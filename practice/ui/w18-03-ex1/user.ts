// Готовый файл: кто вошёл.
export interface User {
  readonly login: string;
  readonly name: string;
  readonly role: 'ADMIN' | 'USER';
}
