// Готовый файл: выполняется перед каждым файлом тестов. В jsdom нет того, что пригодится трекеру позже.
import { vi } from 'vitest';
import { FakeEventSource } from './testing/fake-event-source';

// С этапа 8 трекер слушает события сервера.
vi.stubGlobal('EventSource', FakeEventSource);

// С этапа 10 он открывает окно входа. Рисовать jsdom не умеет, но тесту хватит признака open и события close.
Object.assign(HTMLDialogElement.prototype, {
  showModal(this: HTMLDialogElement) { this.open = true; },
  close(this: HTMLDialogElement) {
    if (!this.open) return;
    this.open = false;
    this.dispatchEvent(new Event('close'));
  },
});
