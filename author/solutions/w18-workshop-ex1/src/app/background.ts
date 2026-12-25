import { HttpContext, HttpContextToken } from '@angular/common/http';

/** Запрос отправила сама страница, без участия человека. Окно с паролем из-за него не открывают. */
export const BACKGROUND = new HttpContextToken<boolean>(() => false);
export const background = (on = true): HttpContext => new HttpContext().set(BACKGROUND, on);
