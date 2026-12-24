import type { Routes } from '@angular/router';
import { CabinetPage } from './cabinet-page';
import { Frame } from './frame';
import { signedIn } from './parts/guards';
import { LoginPage } from './parts/login-page';

export const routes: Routes = [
  {
    path: '', component: Frame, children: [
      { path: 'cabinet', component: CabinetPage, canActivate: [signedIn], title: 'Кабинет' },
      { path: 'login', component: LoginPage, title: 'Вход' },
      { path: '**', redirectTo: 'cabinet' },
    ],
  },
];
