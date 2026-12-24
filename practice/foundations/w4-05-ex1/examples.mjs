// Запуск из корня курса: node practice/foundations/w4-05-ex1/examples.mjs
import { build } from 'esbuild';
import { join } from 'node:path';

const bundle = async options => {
  const result = await build({ absWorkingDir: join(import.meta.dirname, 'example'), entryPoints: ['main.js'], bundle: true, format: 'esm', write: false, charset: 'utf8', ...options });
  return result.outputFiles[0].text.trimEnd();
};
console.log(await bundle());
console.log('--- после сжатия');
console.log(await bundle({ minify: true }));
