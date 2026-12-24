import { afterNextRender, Component, type ElementRef, inject, Injector, signal, viewChild } from '@angular/core';
import { RouterLink } from '@angular/router';
import type { View } from './view';
import { VIEWS_CONFIG } from './views-config';
import { ViewsStore } from './views.store';

@Component({
  selector: 'views-page',
  imports: [RouterLink],
  template: `
    <h1 #title tabindex="-1">Подборки</h1>
    <div role="status">
      @if (store.removed(); as removed) {
        <p class="notice view-removed">Подборка «{{ removed.view.name }}» удалена. <button #undo type="button" class="secondary view-undo" (click)="restore()">Вернуть</button></p>
      }
    </div>
    <p class="view-problem" role="alert">{{ problem() }}</p>
    <ul class="view-list">
      @for (view of store.links(); track view.id) {
        <li class="panel view-item">
          <input #name class="view-name" autocomplete="off" [value]="view.name" [attr.aria-label]="'Название подборки ' + view.name" (change)="rename(view, name)" />
          <a class="view-open" [routerLink]="view.address" [attr.aria-label]="'Открыть подборку ' + view.name">Открыть</a>
          <button type="button" class="secondary view-remove" [attr.aria-label]="'Удалить подборку ' + view.name" (click)="remove(view)">Удалить</button>
        </li>
      }
    </ul>
    @if (!store.links().length) {
      <section class="empty"><p>Подборок пока нет. Отберите заявки и сохраните отбор.</p><a [routerLink]="config.path">К списку</a></section>
    }
  `,
})
export class ViewsPage {
  protected readonly store = inject(ViewsStore);
  protected readonly config = inject(VIEWS_CONFIG);
  protected readonly problem = signal('');
  private readonly title = viewChild.required<ElementRef<HTMLElement>>('title');
  private readonly undo = viewChild<ElementRef<HTMLElement>>('undo');
  private readonly injector = inject(Injector);

  protected rename(view: View, field: HTMLInputElement): void {
    this.problem.set(this.store.rename(view.id, field.value));
    // Отказ не меняет данных, поэтому Angular поле не тронет. Удача могла убрать пробелы по краям.
    field.value = this.store.entityMap()[view.id]?.name ?? '';
  }

  protected remove(view: View): void {
    this.problem.set('');
    this.store.remove(view.id);
    this.focus(() => this.undo());
  }

  protected restore(): void {
    this.problem.set('');
    this.store.undo();
    this.focus(() => this.title());
  }

  /** Нажатая кнопка исчезает: фокус переходит туда, где человек продолжит. */
  private focus(target: () => ElementRef<HTMLElement> | undefined): void {
    afterNextRender(() => target()?.nativeElement.focus(), { injector: this.injector });
  }
}
