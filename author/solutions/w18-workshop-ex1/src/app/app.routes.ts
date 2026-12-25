import type { Routes } from '@angular/router';
import { signedIn, unsavedChanges } from './guards';
import { IssueDetail } from './issue-detail';
import { IssueEditor } from './issue-editor';
import { describeQuery } from './issue-query';
import { IssuesList } from './issues-list';
import { LoginPage } from './login-page';
import { NotFound } from './not-found';
import { SavedPage } from './saved-page';
import { StepsPage } from './steps-page';
import { provideViews, viewsRoutes } from './views';

export const routes: Routes = [
  { path: 'login', component: LoginPage, title: 'Вход' },
  {
    // Всё остальное — для вошедших.
    path: '',
    canActivate: [signedIn],
    children: [
      { path: '', pathMatch: 'full', redirectTo: 'issues' },
      {
        // Список и страница подборок работают с одним store.
        path: '',
        providers: [provideViews({ path: '/issues', storageKey: 'issue-views', describe: describeQuery })],
        children: [
          { path: 'issues', component: IssuesList, title: 'Заявки' },
          { path: 'views', children: viewsRoutes },
        ],
      },
      // Раньше :id, иначе new станет номером заявки.
      { path: 'issues/new', component: IssueEditor, title: 'Новая заявка' },
      { path: 'issues/:id/edit', component: IssueEditor, canDeactivate: [unsavedChanges], title: route => `Правка заявки ${route.paramMap.get('id')}` },
      { path: 'issues/:id/steps', component: StepsPage, canDeactivate: [unsavedChanges], title: route => `Шаги заявки ${route.paramMap.get('id')}` },
      { path: 'issues/:id', component: IssueDetail, title: route => `Заявка ${route.paramMap.get('id')}` },
      { path: 'saved', component: SavedPage, title: 'Избранное' },
      { path: '**', component: NotFound, title: 'Страница не найдена' },
    ],
  },
];
