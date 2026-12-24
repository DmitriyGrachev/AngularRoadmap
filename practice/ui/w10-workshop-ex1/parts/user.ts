// Готовый файл: кто вошёл. Так отвечает GET и POST /api/session.
export interface User {
  login: string;
  name: string;
  role: 'USER' | 'ADMIN';
}
