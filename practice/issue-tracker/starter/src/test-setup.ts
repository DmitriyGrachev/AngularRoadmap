// Готовый файл: выполняется перед каждым файлом тестов.
// До этапа 8 приложению он не нужен. Начиная с него трекер слушает события сервера, а в jsdom нет EventSource.
import { vi } from 'vitest';
import { FakeEventSource } from './testing/fake-event-source';

vi.stubGlobal('EventSource', FakeEventSource);
