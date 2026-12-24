// Готовый файл: адреса занятия.
import type { Routes } from '@angular/router';
import { signedIn } from './guards';
import { LoginPage } from './login-page';
import { AppFrame, FilesPage, HomePage } from './pages';

export const routes: Routes = [
  {
    path: '', component: AppFrame, children: [
      { path: '', pathMatch: 'full', component: HomePage, title: 'Начало' },
      { path: 'files', component: FilesPage, canActivate: [signedIn], title: 'Файлы' },
      { path: 'login', component: LoginPage, title: 'Вход' },
      { path: '**', redirectTo: '' },
    ],
  },
];
