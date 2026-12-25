// A compiled application for a real browser: the Angular compiler, then esbuild. Faster than the CLI and needs no entry in angular.json.
import { createHash, randomUUID } from 'node:crypto';
import { access, copyFile, mkdir, readdir, readFile, rename, rm, writeFile } from 'node:fs/promises';
import { basename, join, resolve } from 'node:path';
import { build } from 'esbuild';
import { compileSolution } from '../solution-loader.mjs';

/**
 * `source` is the folder of the application, `main` the file that starts it, `out` an empty folder for the result.
 * Libraries are published half-compiled and finish in the browser, so the compiler goes there too.
 * `production` turns off the second pass and the other help Angular gives a developer; names stay readable unless `minify` is set.
 * `hashed` puts a hash into the name of the main file as well, as a build for people does.
 */
export async function bundle({ source, main = 'src/main.ts', index = 'src/index.html', styles = 'src/styles.css', out, minify = false, production = minify, hashed = false }) {
  const compiled = join(out, 'compiled'), pages = join(out, 'pages');
  await mkdir(pages, { recursive: true });
  const [entry] = await compileSolution(source, [main], compiled);
  await writeFile(join(compiled, 'package.json'), '{"type":"module"}');
  const common = { bundle: true, target: 'es2022', logLevel: 'silent' };
  const [{ metafile }] = await Promise.all([
    build({ ...common, entryPoints: { main: entry }, outdir: pages, splitting: true, format: 'esm', minify, chunkNames: '[name]-[hash]', entryNames: hashed ? '[name]-[hash]' : '[name]', metafile: true, ...(production ? { define: { ngDevMode: 'false' } } : {}) }),
    // Libraries look for the compiler as soon as they are evaluated, so it has to be there before any of them.
    build({ ...common, stdin: { contents: "import '@angular/compiler';\nimport '@angular/localize/init';", resolveDir: import.meta.dirname }, outfile: join(pages, 'compiler.js'), format: 'iife', minify: true }),
  ]);
  await copyFile(join(source, styles), join(pages, 'styles.css'));
  const html = await readFile(join(source, index), 'utf8'), script = basename(Object.keys(metafile.outputs).find(name => /^main\b.*\.js$/.test(basename(name))));
  await writeFile(join(pages, 'index.html'), html.replace('</head>', '<link rel="stylesheet" href="styles.css"></head>').replace('</body>', `<script src="compiler.js"></script><script src="${script}" type="module"></script></body>`));
  return pages;
}

const cache = resolve(import.meta.dirname, '../../.cache/pages');
/** Gives a finished folder its name. On Windows a virus scanner may hold fresh files for a moment, so a refusal is not the last word. */
async function publish(draft, folder, exists) {
  for (let attempt = 1; ; attempt++) {
    try { return await rename(draft, folder); } catch (error) {
      if (await exists()) return;
      if (attempt === 10) throw error;
      await new Promise(next => setTimeout(next, 100 * attempt));
    }
  }
}
/** The same, but built once for each state of the sources. Two processes may ask at the same time: the slower one takes what is ready. */
export async function readyPages({ source, ...options }) {
  const hash = createHash('sha256').update(await readFile(import.meta.filename)).update(JSON.stringify(options));
  for (const entry of (await readdir(source, { recursive: true, withFileTypes: true })).filter(entry => entry.isFile()).map(entry => join(entry.parentPath, entry.name)).sort()) hash.update(entry).update(await readFile(entry));
  const folder = join(cache, hash.digest('hex').slice(0, 16)), exists = () => access(join(folder, 'pages/index.html')).then(() => true, () => false);
  if (!await exists()) {
    const draft = join(cache, randomUUID());
    try { await bundle({ source, ...options, out: draft }); await publish(draft, folder, exists); } finally { await rm(draft, { recursive: true, force: true, maxRetries: 5 }); }
  }
  return join(folder, 'pages');
}
