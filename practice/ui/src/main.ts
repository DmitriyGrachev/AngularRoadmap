import { bootstrapApplication } from '@angular/platform-browser';
import type { ApplicationConfig } from '@angular/core';
import * as current from './current';

// Занятие может передать провайдеры: маршруты, HTTP, настройки. Если их нет, хватает пустой конфигурации.
const config = (current as { config?: ApplicationConfig }).config ?? { providers: [] };

bootstrapApplication(current.Preview, config).catch(error => console.error(error));
