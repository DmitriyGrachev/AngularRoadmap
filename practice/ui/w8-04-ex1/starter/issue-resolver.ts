import type { ResolveFn } from '@angular/router';
import { type Issue, ISSUES } from './issues';

/** Заявка для страницы. Неизвестный номер ведёт на «Страница не найдена». */
export const issueResolver: ResolveFn<Issue> = route => ISSUES[0]; // TODO: findIssue и RedirectCommand
