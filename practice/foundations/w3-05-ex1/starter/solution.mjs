/** Хранилище заявок: отдаёт список, меняет его и сообщает об изменениях. */
export class IssueStore {
  constructor(issues = []) {
    // TODO: данные видны и меняются снаружи. Сделайте поля приватными, а массив скопируйте.
    this.items = issues;
    this.listeners = [];
  }

  get issues() {
    return this.items;
  }

  /** Добавляет открытую заявку и возвращает её. Пустая тема — ошибка. */
  add(title) {
    // TODO
  }

  /** Закрывает заявку. Неизвестный id — ошибка, уже закрытая — без изменений и без уведомления. */
  complete(id) {
    // TODO
  }

  /** Возвращает список к состоянию до последнего изменения. Метод передают кнопке: onClick(store.undo). */
  undo() {
    // TODO
  }

  /** Подписывает на изменения и возвращает функцию отписки. */
  subscribe(listener) {
    this.listeners.push(listener);
    // TODO
  }

  notify() {
    // TODO: почему здесь this.items недоступен?
    this.listeners.forEach(function (listener) {
      listener(this.items);
    });
  }
}

/** То же хранилище, которое помнит, какие заявки закрыли. */
export class LoggedStore extends IssueStore {
  log = [];
  // TODO: дополните complete родителя, не копируя его.
}
