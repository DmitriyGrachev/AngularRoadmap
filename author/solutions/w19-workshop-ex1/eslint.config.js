// Правила линтера для трекера. Запуск: npm.cmd run practice:lint
import angular from 'angular-eslint';
import { defineConfig } from 'eslint/config';
import typescript from 'typescript-eslint';

/** Какие пути нельзя писать в import и что сказать автору. */
const forbid = (group, message) => ({ 'no-restricted-imports': ['error', { patterns: [{ group, message }] }] });

export default defineConfig([
  {
    files: ['**/*.ts'],
    extends: [typescript.configs.recommended, angular.configs.tsRecommended],
    // Шаблоны внутри компонентов проверяются теми же правилами, что и отдельные .html.
    processor: angular.processInlineTemplates,
  },
  {
    files: ['**/*.html'],
    extends: [angular.configs.templateRecommended, angular.configs.templateAccessibility],
  },
  {
    files: ['**/app/**/*.ts'],
    ignores: ['**/app/views/**'],
    rules: forbid(['**/views/*'], 'Подборки видны снаружи только через ./views: файлы внутри папки могут измениться.'),
  },
  {
    files: ['**/app/views/**/*.ts'],
    rules: forbid(['../*', '!../schema'], 'Подборки не знают о заявках. То, что им нужно, передайте через provideViews.'),
  },
]);
