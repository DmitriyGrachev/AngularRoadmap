// Exercises where the learner writes tests: the tests must accept the right code and reject broken code.
import { randomUUID } from 'node:crypto';
import { cp, mkdir, readFile, rm, writeFile } from 'node:fs/promises';
import { join, resolve } from 'node:path';
import { ok, runFile } from './define.mjs';

const root = resolve(import.meta.dirname, '../..');

/** `exercise` names the author solution to test, `test` is the learner's test file, `minimum` is the least number of tests. */
export function suite({ exercise, test, minimum, promises }) {
  async function run(project, change) {
    const directory = join(root, '.cache/solutions', randomUUID());
    await mkdir(directory, { recursive: true });
    try {
      await cp(join(root, 'author/solutions', exercise), directory, { recursive: true });
      await cp(join(project.directory, test), join(directory, test));
      if (change) {
        const path = join(directory, change.file), source = await readFile(path, 'utf8');
        if (!source.includes(change.from)) throw new Error(`Проверка устарела: в ${change.file} нет «${change.from}».`);
        await writeFile(path, source.replace(change.from, change.to));
      }
      const { stdout } = await runFile({ directory }, test, ['--test', '--test-reporter=tap']);
      return { passed: Number(/^# pass (\d+)/m.exec(stdout)?.[1] ?? 0), failed: [...stdout.matchAll(/^\s*not ok \d+ - (.+)$/gm)].map(match => match[1]) };
    } finally { await rm(directory, { recursive: true, force: true }); }
  }
  return {
    accepts: async project => {
      const { passed, failed } = await run(project);
      ok(failed.length === 0, `На верной реализации ваши тесты падают: ${failed.map(name => `«${name}»`).join(', ')}. Сверьте ожидание с договором в README.`);
      ok(passed >= minimum, `Сейчас тестов: ${passed}. Договор обещает больше: ${promises}.`);
    },
    /** One broken promise: replaces a piece of the author's file and waits for a failing test. */
    catches: (promise, file, from, to) => async project => ok((await run(project, { file, from, to })).failed.length > 0, `Ваши тесты не заметили испорченную реализацию. Нарушенное обещание: ${promise}`),
  };
}
