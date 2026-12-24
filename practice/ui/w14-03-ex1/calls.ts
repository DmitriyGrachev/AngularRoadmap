// Готовый файл: выдуманные звонки.
export type CallResult = 'answered' | 'missed' | 'callback';
export interface Call { id: string; name: string; time: string; result: CallResult; note: string }

export const RESULT_LABELS: Record<CallResult, string> = { answered: 'Принят', missed: 'Пропущен', callback: 'Перезвонить' };

const LONG = 'Не может войти после смены пароля. Проверили раскладку и Caps Lock, сбросили пароль ещё раз, письмо пришло через двадцать минут. Просит объяснить, почему так долго. Обещали ответить до конца дня.\nПовторный звонок: письмо приходит, но ссылка открывает пустую страницу. Снимок экрана приложен к заявке.';
export const CALLS: readonly Call[] = [
  { id: 'c1', name: 'Ольга Климова', time: '09:12', result: 'answered', note: LONG },
  { id: 'c2', name: 'Иван Серов', time: '09:40', result: 'missed', note: 'Сообщение не оставил.' },
  { id: 'c3', name: 'Анна Мельник', time: '10:05', result: 'callback', note: 'Занята до обеда. Перезвонить после 14:00, спросить про отчёт за сентябрь: в нём не сходятся итоги по двум отделам, и бухгалтерия ждёт исправленный файл. Почта та же, телефон рабочий.' },
  { id: 'c4', name: 'Пётр Гай', time: '10:31', result: 'answered', note: 'Вопрос решён.' },
  { id: 'c5', name: 'Мария Климова', time: '11:02', result: 'missed', note: '' },
];
