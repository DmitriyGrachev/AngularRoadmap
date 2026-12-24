/** Карта приложения. Имена пишите так, как они записаны в коде: 'SummaryComponent', 'MessageService.show'. */
export const map: AppMap = {
  // Адрес /queue
  /** 1. Модуль, который открывает очередь по адресу /queue. */
  route: 'AppRoutingModule',
  /** 2. Компонент, который появится на месте <router-outlet>. */
  page: 'QueuePageComponent',

  // Заявка на экране
  /** 3. Класс, у которого страница берёт готовый список. */
  owner: 'QueueStoreService',
  /** 4. Метод, который отправляет запрос списка: 'Класс.метод'. */
  request: 'IssueApiService.list',
  /** 5. Модуль, благодаря которому таблица очереди знает тег <status-badge>. */
  badge: 'SharedModule',

  // Кнопка «Взять»
  /** 6. Методы от события таблицы до запроса PATCH, по порядку. */
  take: ['QueuePageComponent.onTake', 'QueueStoreService.take', 'IssueApiService.setStatus'],

  // Предскажите по коду, потом проверьте в браузере
  /** 7. Человек выбрал статус, ушёл в сводку и вернулся. Отбор сохранится? */
  filterSurvives: true,
  /** 8. Ушёл новый запрос списка, а прежний ещё не ответил. Что станет с прежним? */
  previousRequest: 'отменён',
};

interface AppMap {
  route: string;
  page: string;
  owner: string;
  request: string;
  badge: string;
  take: [string, string, string];
  filterSurvives: boolean | null;
  previousRequest: 'отменён' | 'ответит, и ответ покажут' | 'ответит, но ответ пропустят' | null;
}
