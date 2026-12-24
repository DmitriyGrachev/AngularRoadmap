// Готовый файл: заявки для недели 8. На неделе 9 их заменит ответ сервера.
import type { Issue } from './models';

export const ISSUES: readonly Issue[] = [
  { id: 'ISS-001', title: 'Не приходит письмо о смене пароля', description: 'Письмо не доходит ни на почту, ни в спам. Повторный запрос не помогает.', status: 'OPEN', priority: 'HIGH', createdAt: '2026-09-02T08:15:00Z' },
  { id: 'ISS-002', title: 'Обновить снимки в справке', description: 'На снимках старая шапка.', status: 'DONE', priority: 'LOW', createdAt: '2026-09-05T12:00:00Z' },
  { id: 'ISS-003', title: 'Фильтр забывает выбор', description: 'После открытия заявки и возврата фильтр сбрасывается.', status: 'OPEN', priority: 'MEDIUM', createdAt: '2026-09-09T09:30:00Z' },
  { id: 'ISS-004', title: 'Долго открывается годовой отчёт', description: 'Отчёт за год открывается около минуты.', status: 'IN_PROGRESS', priority: 'HIGH', createdAt: '2026-09-12T14:45:00Z' },
  { id: 'ISS-005', title: 'Опечатка в письме клиенту', description: '', status: 'DONE', priority: 'LOW', createdAt: '2026-09-14T07:20:00Z' },
  { id: 'ISS-006', title: 'Кнопка уходит за край экрана', description: 'На телефоне шириной 360 пикселей не видно кнопку «Сохранить».', status: 'OPEN', priority: 'LOW', createdAt: '2026-09-18T10:05:00Z' },
  { id: 'ISS-007', title: 'Не открывается вложение', description: 'Файлы больше 10 МБ дают пустую страницу.', status: 'IN_PROGRESS', priority: 'MEDIUM', createdAt: '2026-09-21T16:40:00Z' },
  { id: 'ISS-008', title: 'Добавить поиск по номеру', description: 'Операторы диктуют номер заявки по телефону.', status: 'OPEN', priority: 'MEDIUM', createdAt: '2026-09-23T11:10:00Z' },
  { id: 'ISS-009', title: 'Ёлочки вместо прямых кавычек', description: 'В заголовках писем нужны «ёлочки».', status: 'OPEN', priority: 'LOW', createdAt: '2026-09-25T13:00:00Z' },
  { id: 'ISS-010', title: 'Доступ для нового сотрудника', description: 'Нужен доступ к очереди поддержки.', status: 'DONE', priority: 'HIGH', createdAt: '2026-09-28T09:00:00Z' },
  { id: 'ISS-011', title: 'Журнал входов показывает чужие записи', description: 'Сотрудник видит входы другого отдела.', status: 'OPEN', priority: 'HIGH', createdAt: '2026-09-30T15:25:00Z' },
  { id: 'ISS-012', title: 'Настроить перенос строк в описании', description: 'Длинное слово растягивает карточку.', status: 'IN_PROGRESS', priority: 'LOW', createdAt: '2026-10-01T08:00:00Z' },
];
