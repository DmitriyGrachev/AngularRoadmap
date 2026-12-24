import { bootstrapApplication } from '@angular/platform-browser';
import { config, Preview } from './current'; // страница занятия, которое выбрала команда practice:ui

bootstrapApplication(Preview, config).catch(error => console.error(error));
