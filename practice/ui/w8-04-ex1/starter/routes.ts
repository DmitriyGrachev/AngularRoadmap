import type { Routes } from '@angular/router';
import adminRoutes from './admin/admin-routes';
import { IssuePage } from './issue-page';
import { IssuesPage } from './issues-page';
import { LoginPage } from './login-page';
import { NotFoundPage } from './not-found-page';
import { ProfilePage } from './profile-page';

// Сейчас страницы открыты всем, рамки нет, а раздел «Управление» загружается каждому.
export const routes: Routes = [
  { path: '', pathMatch: 'full', redirectTo: 'issues' },
  { path: 'login', component: LoginPage, title: 'Вход' },
  { path: 'issues', component: IssuesPage, title: 'Заявки' },
  { path: 'issues/:id', component: IssuePage, title: 'Заявка' },
  { path: 'profile', component: ProfilePage, title: 'Профиль' },
  { path: 'admin', children: adminRoutes },
  { path: '**', component: NotFoundPage, title: 'Страница не найдена' },
];
