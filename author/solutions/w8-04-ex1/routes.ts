import type { Routes } from '@angular/router';
import { AppShell } from './app-shell';
import { adminOnly, signedIn, unsavedChanges } from './guards';
import { IssuePage } from './issue-page';
import { issueResolver } from './issue-resolver';
import { CommentsTab, DescriptionTab } from './issue-tabs';
import { IssuesPage } from './issues-page';
import { LoginPage } from './login-page';
import { NotFoundPage } from './not-found-page';
import { ProfilePage } from './profile-page';

export const routes: Routes = [
  { path: '', pathMatch: 'full', redirectTo: 'issues' },
  { path: 'login', component: LoginPage, title: 'Вход' },
  {
    path: '',
    component: AppShell,
    canActivate: [signedIn],
    children: [
      { path: 'issues', component: IssuesPage, title: 'Заявки' },
      {
        path: 'issues/:id',
        component: IssuePage,
        resolve: { issue: issueResolver },
        title: 'Заявка',
        children: [
          { path: '', pathMatch: 'full', component: DescriptionTab },
          { path: 'comments', component: CommentsTab, title: 'Обсуждение' },
        ],
      },
      { path: 'profile', component: ProfilePage, canDeactivate: [unsavedChanges], title: 'Профиль' },
      { path: 'admin', canMatch: [adminOnly], loadChildren: () => import('./admin/admin-routes') },
    ],
  },
  { path: '**', component: NotFoundPage, title: 'Страница не найдена' },
];
