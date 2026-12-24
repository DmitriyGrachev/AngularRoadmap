// Готовый файл: значки, которые работают без интернета.
import { type EnvironmentProviders, inject, provideAppInitializer } from '@angular/core';
import { MatIconRegistry } from '@angular/material/icon';
import { DomSanitizer } from '@angular/platform-browser';

const SHAPES = {
  add: 'M11 5h2v6h6v2h-6v6h-2v-6H5v-2h6z',
  more: 'M10 4h4v4h-4zm0 6h4v4h-4zm0 6h4v4h-4z',
  edit: 'M4 20v-4L16 4l4 4L8 20z',
  done: 'M9 16.2 4.8 12 3.4 13.4 9 19 21 7l-1.4-1.4z',
  delete: 'M9 3h6l1 2h4v2H4V5h4zM6 9h12l-1 12H7z',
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
