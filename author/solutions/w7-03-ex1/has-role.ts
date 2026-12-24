import { Directive, effect, inject, input, TemplateRef, ViewContainerRef } from '@angular/core';
import { currentRole, type Role } from './session';

/** Показывает образец только нужной роли: *hasRole="'ADMIN'; else denied". */
@Directive({
  selector: '[hasRole]',
})
export class HasRole {
  readonly hasRole = input.required<Role>();
  /** Часть «else …»: имя входа — имя директивы плюс слово с заглавной буквы. */
  readonly hasRoleElse = input<TemplateRef<unknown>>();

  constructor() {
    const own = inject<TemplateRef<unknown>>(TemplateRef);
    const place = inject(ViewContainerRef);
    effect(() => {
      const template = currentRole() === this.hasRole() ? own : this.hasRoleElse();
      place.clear();
      if (template) place.createEmbeddedView(template);
    });
  }
}
