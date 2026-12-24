import { inject } from '@angular/core';
import { RedirectCommand, type ResolveFn, Router } from '@angular/router';
import { findIssue, type Issue } from './issues';

/** Заявка для страницы. Неизвестный номер ведёт на «Страница не найдена». */
export const issueResolver: ResolveFn<Issue> = async (route, state) => {
  const router = inject(Router); // до первого await: дальше inject не работает
  const issue = await findIssue(route.paramMap.get('id'));
  return issue ?? new RedirectCommand(router.parseUrl('/not-found'), { browserUrl: state.url });
};
