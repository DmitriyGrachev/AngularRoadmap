// Готовый файл: заявки приложения.
import { Injectable, signal } from '@angular/core';
import type { Issue } from './issues';

@Injectable({ providedIn: 'root' })
export class IssueStore {
  private readonly list = signal<readonly Issue[]>([
    { id: 'ISS-001', title: 'Не приходит письмо', status: 'OPEN', note: 'Проверить спам' },
    { id: 'ISS-002', title: 'Обновить справку', status: 'DONE', note: '' },
    { id: 'ISS-003', title: 'Фильтр забывает выбор', status: 'OPEN', note: '' },
    { id: 'ISS-004', title: 'Долго открывается отчёт', status: 'OPEN', note: 'Спросить про индекс' },
    { id: 'ISS-005', title: 'Опечатка в письме', status: 'DONE', note: '' },
    { id: 'ISS-006', title: 'Кнопка за краем экрана', status: 'OPEN', note: '' },
    { id: 'ISS-007', title: 'Не открывается вложение', status: 'OPEN', note: '' },
  ]);
  readonly issues = this.list.asReadonly();

  saveNote(id: string, note: string): void {
    this.list.update(list => list.map(issue => issue.id === id ? { ...issue, note } : issue));
  }
}
