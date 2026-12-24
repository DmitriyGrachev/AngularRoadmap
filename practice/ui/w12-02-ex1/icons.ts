// Готовый файл: значки, которые работают без интернета.
import { type EnvironmentProviders, inject, provideAppInitializer } from '@angular/core';
import { MatIconRegistry } from '@angular/material/icon';
import { DomSanitizer } from '@angular/platform-browser';

const SHAPES = {
  add: 'M11 5h2v6h6v2h-6v6h-2v-6H5v-2h6z',
  close: 'M6.4 5 12 10.6 17.6 5 19 6.4 13.4 12 19 17.6 17.6 19 12 13.4 6.4 19 5 17.6 10.6 12 5 6.4z',
  warning: 'M12 3 1.5 21h21zm-1 7h2v5h-2zm0 6.5h2v2h-2z',
};

/** Регистрирует значки до первой отрисовки. Дальше они доступны по имени: <mat-icon svgIcon="add" />. */
export function provideIcons(): EnvironmentProviders {
  return provideAppInitializer(() => {
    const registry = inject(MatIconRegistry), sanitizer = inject(DomSanitizer);
    for (const [name, path] of Object.entries(SHAPES)) {
      // Разметка — константа этого файла. Чужой SVG так доверять нельзя.
      registry.addSvgIconLiteral(name, sanitizer.bypassSecurityTrustHtml(`<svg viewBox="0 0 24 24"><path d="${path}"/></svg>`));
    }
  });
}
