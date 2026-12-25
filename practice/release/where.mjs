// Готовый файл: переводит место из отчёта о сбое в строку исходного кода.
// Запуск: node practice/release/where.mjs main-SZSBPD5R.js:1:5210
import { readdir, readFile } from 'node:fs/promises';
import { SourceMap } from 'node:module';
import { join } from 'node:path';

const root = join(import.meta.dirname, '../..');
const [, file, line, column] = /([\w-]+\.js):(\d+):(\d+)/.exec(process.argv[2] ?? '') ?? [];
if (!file) { console.error('Укажите место из стека, например: main-SZSBPD5R.js:1:5210'); process.exit(1); }

/** Карта для файла с этим хешем одна, в каком бы выпуске она ни лежала. */
async function findMap() {
  for (const [folder, inside] of [['dist/releases', 'maps'], ['.cache/shop', '']]) {
    for (const release of await readdir(join(root, folder)).catch(() => [])) {
      const text = await readFile(join(root, folder, release, inside, `${file}.map`), 'utf8').catch(() => null);
      if (text) return { release, map: JSON.parse(text) };
    }
  }
  return null;
}

const found = await findMap();
if (!found) { console.error(`Карты для ${file} нет. Этот выпуск собирали не здесь или без sourceMap.`); process.exit(1); }
// В стеке строки и столбцы считают с единицы, в карте — с нуля.
const { originalSource, originalLine, originalColumn } = new SourceMap(found.map).findEntry(line - 1, column - 1);
if (originalSource === undefined) { console.error('В карте такого места нет. Проверьте оба числа.'); process.exit(1); }

const code = found.map.sourcesContent[found.map.sources.indexOf(originalSource)].split('\n');
console.log(`Выпуск ${found.release}, ${originalSource}:${originalLine + 1}:${originalColumn + 1}`);
for (let index = Math.max(0, originalLine - 1); index <= originalLine + 1 && index < code.length; index++) console.log(`${index === originalLine ? '>' : ' '} ${String(index + 1).padStart(4)}  ${code[index]}`);
