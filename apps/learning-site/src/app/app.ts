import { Component, computed, inject, signal } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { NavigationEnd, Router, RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { filter, map, tap } from 'rxjs';
import { CourseService } from './course.service';
import { Icon } from './icon';

@Component({
  selector: 'app-root',
  imports: [RouterLink, RouterLinkActive, RouterOutlet, Icon],
  templateUrl: './app.html'
})
export class App {
  course = inject(CourseService);
  menuOpen = signal(false);
  private url = toSignal(inject(Router).events.pipe(
    filter(event => event instanceof NavigationEnd), tap(() => this.menuOpen.set(false)), map(event => event.urlAfterRedirects),
  ), { initialValue: '' });
  nav = [
    { path: '/today', label: 'Сегодня', icon: 'home' },
    { path: '/roadmap', label: 'Роадмап', icon: 'book' },
    { path: '/training', label: 'Практика', icon: 'code' },
    { path: '/mechanisms', label: 'Механизмы', icon: 'flask' },
    { path: '/journal', label: 'Журнал ошибок', icon: 'repeat' },
    { path: '/progress', label: 'Прогресс', icon: 'chart' },
    { path: '/reference', label: 'Справочник', icon: 'search' }
  ];
  skipToContent(event: Event) {
    event.preventDefault();
    document.getElementById('main-content')?.focus();
  }
  pageLabel = computed(() => this.url().startsWith('/lessons') ? 'Урок' : this.nav.find(item => this.url().startsWith(item.path))?.label ?? 'Сегодня');
}
