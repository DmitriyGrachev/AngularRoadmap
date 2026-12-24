// Маленькая сборка, готовый файл. Те же шаги выполняет ng build, только здесь виден каждый.
import { build } from 'esbuild';
import { readFile, rm, writeFile } from 'node:fs/promises';
import { basename } from 'node:path';

const project = import.meta.dirname;
process.chdir(project); // пути ниже считаются от папки проекта, откуда бы её ни запустили
await rm('dist', { recursive: true, force: true });

try {
  const { metafile } = await build({
    absWorkingDir: project,
    entryPoints: ['src/main.js', 'src/styles.css'],
    outdir: 'dist',
    bundle: true,                // пройти по всем import и сложить модули в один файл
    format: 'esm',
    minify: true,                // убрать пробелы, укоротить имена
    sourcemap: true,             // карта: место в сборке → место в исходнике
    entryNames: '[name]-[hash]', // другое содержимое — другое имя, старый кеш не мешает
    metafile: true,              // список созданных файлов
    logLevel: 'info',
  });

  // Имена с хешем заранее неизвестны, поэтому в страницу их вписывает сборка.
  let html = await readFile('src/index.html', 'utf8');
  for (const path of Object.keys(metafile.outputs)) {
    const file = basename(path);
    html = html.replace(`"${file.replace(/-\w+\./, '.')}"`, `"${file}"`);
  }
  await writeFile('dist/index.html', html);
} catch {
  process.exitCode = 1; // причину esbuild уже напечатал
}
