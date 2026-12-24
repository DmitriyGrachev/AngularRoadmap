// Правила линтера для трекера. Запуск: npm.cmd run practice:lint
import angular from 'angular-eslint';
import { defineConfig } from 'eslint/config';
import typescript from 'typescript-eslint';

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
]);
