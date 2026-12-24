import { Injectable } from '@angular/core';
import { ISSUES } from './issues-data';

/** Заявки приложения. Все страницы получают их отсюда. */
@Injectable({ providedIn: 'root' })
export class IssueService {
  readonly issues = ISSUES; // TODO: signal, доступный снаружи только для чтения
}
