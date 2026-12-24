// Готовый файл: сервис с заявками, как в уроке w8-01.
import { Injectable, signal } from '@angular/core';
import type { Issue } from './issues';

@Injectable({ providedIn: 'root' })
export class IssueStore {
  private readonly list = signal<readonly Issue[]>([
    { id: 'ISS-001', title: 'Не приходит письмо', status: 'OPEN' },
    { id: 'ISS-002', title: 'Обновить справку', status: 'DONE' },
    { id: 'ISS-003', title: 'Фильтр забывает выбор', status: 'OPEN' },
    { id: 'ISS-004', title: 'Долго открывается отчёт', status: 'IN_PROGRESS' },
    { id: 'ISS-005', title: 'Опечатка в письме', status: 'DONE' },
  ]);
  readonly issues = this.list.asReadonly();
}
