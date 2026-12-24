// Готовый файл. Запуск из корня курса: node practice/foundations/w2-workshop-ex1/main.mjs
// Другой файл и другая дата: node …/main.mjs C:\путь\issues.txt 2026-11-01
import { readFile } from 'node:fs/promises';
import { buildReport, formatReport, parseIssues } from './solution.mjs';

const file = process.argv[2] ?? new URL('./issues.txt', import.meta.url);
const today = process.argv[3] ?? '2026-10-18';
const { issues, errors } = parseIssues(await readFile(file, 'utf8'));
console.log(formatReport(buildReport(issues, today), errors));
