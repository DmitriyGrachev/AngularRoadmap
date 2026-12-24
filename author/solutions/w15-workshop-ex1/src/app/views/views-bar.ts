import { afterNextRender, Component, computed, ElementRef, inject, Injector, linkedSignal } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { VIEWS_CONFIG } from './views-config';
import { ViewsStore } from './views.store';

/** Строка подборок на странице списка: открыть готовую или сохранить нынешний отбор. */
@Component({
  selector: 'views-bar',
  imports: [RouterLink],
  template: `
    <section class="views" aria-label="Подборки">
      @for (view of store.links(); track view.id) {
        <a class="view-link" [routerLink]="view.address" [attr.aria-current]="view.query === current() ? 'true' : null">{{ view.name }}</a>
      }
      @if (current() && !saved()) {
        <form class="view-save" (submit)="$event.preventDefault(); save(name.value)">
          <input #name name="view-name" aria-label="Название подборки" placeholder="Название подборки" autocomplete="off"
            aria-describedby="view-problem" [attr.aria-invalid]="problem() ? 'true' : null" (input)="problem.set('')" />
          <button type="submit" class="secondary">Сохранить отбор</button>
          <span class="view-problem" id="view-problem" role="alert">{{ problem() }}</span>
        </form>
      }
    </section>
  `,
})
export class ViewsBar {
  protected readonly store = inject(ViewsStore);
  private readonly config = inject(VIEWS_CONFIG);
  private readonly params = toSignal(inject(ActivatedRoute).queryParamMap, { requireSync: true });
  private readonly element = inject<ElementRef<HTMLElement>>(ElementRef);
  private readonly injector = inject(Injector);

  /** Нынешний отбор. Строки подборок записаны тем же способом, поэтому их можно просто сравнить. */
  protected readonly current = computed(() => this.config.describe(this.params()));
  protected readonly saved = computed(() => this.store.entities().some(view => view.query === this.current()));
  protected readonly problem = linkedSignal<string, string>({ source: this.current, computation: () => '' });

  protected save(name: string): void {
    const problem = this.store.save(name, this.current());
    this.problem.set(problem);
    // Форма исчезнет вместе с фокусом: отдаём его новой подборке.
    if (!problem) afterNextRender(() => this.element.nativeElement.querySelector<HTMLElement>('[aria-current]')?.focus(), { injector: this.injector });
  }
}
