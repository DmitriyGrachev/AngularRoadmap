import { Directive, input, TemplateRef } from '@angular/core';
import type { Role } from './session';

/** Показывает образец только нужной роли: *hasRole="'ADMIN'; else denied". */
@Directive({
  selector: '[hasRole]',
})
export class HasRole {
  readonly hasRole = input.required<Role>();
  /** Часть «else …»: имя входа — имя директивы плюс слово с заглавной буквы. */
  readonly hasRoleElse = input<TemplateRef<unknown>>();
  // TODO: создать вид из своего образца или из hasRoleElse, следить за currentRole.
}
