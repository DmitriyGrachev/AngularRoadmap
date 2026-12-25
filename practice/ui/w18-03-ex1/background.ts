// Готовый файл: пометка запросов, которые страница отправляет сама, без участия человека.
import { HttpContext, HttpContextToken } from '@angular/common/http';

export const BACKGROUND = new HttpContextToken<boolean>(() => false);
export const background = (): HttpContext => new HttpContext().set(BACKGROUND, true);
