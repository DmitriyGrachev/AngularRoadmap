export interface LessonMeta { id: string; week: number; order: number; title: string; minutes: number; contentPath: string; prerequisites: string[]; readiness: 'ready' | 'planned'; exerciseIds: string[]; summary?: string }
export interface ExerciseMeta { id: string; lessonId: string; assessmentRevision: number; mode: 'automated' | 'manual'; workspacePath: string; editablePaths: string[]; requiredCheckIds: string[]; targetKey?: string; rubricPath?: string }
export interface Curriculum { schemaVersion: 1; weeks?: { id?: number; week?: number; title: string; [key: string]: unknown }[]; lessons: LessonMeta[]; exercises: ExerciseMeta[] }
export interface AssessmentCheck { id: string; status: 'passed' | 'failed' | 'skipped'; message: string }
export interface AssessmentReport { schemaVersion: 1; runId: string; exerciseId: string; assessmentRevision: number; finishedAt: string; outcome: 'passed' | 'failed' | 'error' | 'interrupted'; checks: AssessmentCheck[] }
export interface LessonRecord { startedAt?: string; readAt?: string; practiceMode?: 'independent' | 'guided'; masteredAt?: string | null; reviews?: { at: string; result: 'remembered' | 'repeat' }[] }
export interface ProgressSnapshot { schemaVersion: 1; lessonRecords: Record<string, LessonRecord>; attempts: AssessmentReport[] }
export type ValidationResult<T> = { ok: true; value: T } | { ok: false; errors: string[] };
export interface MergePreview { snapshot: ProgressSnapshot; conflicts: { lessonId: string; local: LessonRecord; incoming: LessonRecord }[] }
const lessonTargetKeys = [
  'w1-01', 'w1-02', 'w1-03', 'w2-01', 'w2-02', 'w2-04', 'w2-05', 'w2-workshop',
  'w3-01', 'w3-02', 'w3-03', 'w3-04', 'w3-05', 'w3-workshop', 'w4-01', 'w4-02', 'w4-03', 'w4-04', 'w4-05', 'w4-workshop',
  'w5-01', 'w5-02', 'w5-03', 'w5-04', 'w5-05', 'w5-workshop',
  'w6-01', 'w6-02', 'w6-03', 'w6-04', 'w6-05', 'w6-workshop', 'w7-01', 'w7-02', 'w7-03', 'w7-04', 'w7-05', 'w7-workshop',
  'w8-01', 'w8-02', 'w8-03', 'w8-04', 'w8-05', 'w8-workshop', 'w9-01', 'w9-02', 'w9-03', 'w9-04', 'w9-05', 'w9-workshop',
  'w10-01', 'w10-02', 'w10-03', 'w10-04', 'w10-05', 'w10-workshop', 'w11-01', 'w11-02', 'w11-03', 'w11-04', 'w11-05', 'w11-workshop',
  'w12-01', 'w12-02', 'w12-03', 'w12-04', 'w12-05', 'w12-workshop', 'w13-01', 'w13-02', 'w13-03', 'w13-04', 'w13-05', 'w13-workshop',
  'w14-01', 'w14-02', 'w14-03', 'w14-workshop', 'w15-01', 'w15-02', 'w15-03', 'w15-workshop',
  'w16-01', 'w16-02', 'w16-03', 'w16-workshop', 'w17-01', 'w17-02', 'w17-03', 'w17-workshop',
  'w18-01', 'w18-02', 'w18-03', 'w18-workshop', 'w19-01', 'w19-02', 'w19-03', 'w19-workshop'
].map(id => `${id}-ex1`);
export const targetKeys: readonly string[] = [
  'foundations-w2-03',
  ...lessonTargetKeys, 'w19-workshop-ex2',
  ...Array.from({ length: 16 }, (_, index) => `checks-${String(index + 1).padStart(2, '0')}`),
  ...Array.from({ length: 12 }, (_, index) => `bug-${String(index + 1).padStart(2, '0')}`),
  ...Array.from({ length: 12 }, (_, index) => `middle-${String(index + 1).padStart(2, '0')}`)
];
const object = (value: unknown): value is Record<string, unknown> => typeof value === 'object' && value !== null && !Array.isArray(value);
const text = (value: unknown): value is string => typeof value === 'string' && value.trim().length > 0;
const strings = (value: unknown): value is string[] => Array.isArray(value) && value.every(text) && new Set(value).size === value.length;
const integer = (value: unknown): value is number => Number.isInteger(value) && Number(value) > 0;
const date = (value: unknown): value is string => typeof value === 'string' && /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d+)?(?:Z|[+-]\d{2}:\d{2})$/.test(value) && Number.isFinite(Date.parse(value));
export const safeRelativePath = (value: unknown): value is string => text(value) && !value.includes('\\') && !/[:?#\u0000]/.test(value) && !value.startsWith('/') && value.split('/').every(part => part !== '..' && part !== '.' && part.length > 0);
const result = <T>(value: unknown, errors: string[]): ValidationResult<T> => errors.length ? { ok: false, errors } : { ok: true, value: value as T };
const equal = (a: unknown, b: unknown): boolean => stable(a) === stable(b);
function stable(value: unknown): string { return JSON.stringify(value, (_key, item: unknown) => object(item) ? Object.fromEntries(Object.keys(item).sort().map(key => [key, item[key]])) : item); }

export function validateCurriculum(value: unknown): ValidationResult<Curriculum> {
  const errors: string[] = [];
  if (!object(value) || value['schemaVersion'] !== 1) return { ok: false, errors: ['Неподдерживаемая версия каталога: ожидается schemaVersion 1.'] };
  if (!Array.isArray(value['lessons']) || !Array.isArray(value['exercises'])) return { ok: false, errors: ['В каталоге нужны списки lessons и exercises.'] };
  const lessons = value['lessons'], exercises = value['exercises'];
  const ids = new Set<string>();
  for (const item of [...lessons, ...exercises]) {
    if (!object(item) || !text(item['id']) || !/^[a-z0-9-]+$/.test(item['id'])) { errors.push('У материала отсутствует допустимый id.'); continue; }
    if (ids.has(item['id'])) errors.push(`Повторяющийся id: ${item['id']}.`);
    ids.add(item['id']);
  }
  for (const lesson of lessons) {
    if (!object(lesson)) { errors.push('Повреждена запись урока.'); continue; }
    const id = String(lesson['id']);
    if (!integer(lesson['week']) || !integer(lesson['order']) || !integer(lesson['minutes']) || !text(lesson['title'])) errors.push(`${id}: нужны неделя, порядок, длительность и заголовок.`);
    if (!safeRelativePath(lesson['contentPath']) || !String(lesson['contentPath']).endsWith('.md')) errors.push(`${id}: небезопасный путь Markdown.`);
    if (!['ready', 'planned'].includes(String(lesson['readiness']))) errors.push(`${id}: неизвестная готовность.`);
    if (!strings(lesson['prerequisites']) || !strings(lesson['exerciseIds'])) { errors.push(`${id}: нужны уникальные prerequisites и exerciseIds.`); continue; }
    for (const prerequisite of lesson['prerequisites']) if (!lessons.some(l => object(l) && l['id'] === prerequisite)) errors.push(`${id}: неизвестный prerequisite ${prerequisite}.`);
    for (const exerciseId of lesson['exerciseIds']) if (!exercises.some(e => object(e) && e['id'] === exerciseId && e['lessonId'] === id)) errors.push(`${id}: неизвестное или чужое упражнение ${exerciseId}.`);
  }
  for (const exercise of exercises) {
    if (!object(exercise)) { errors.push('Повреждена запись упражнения.'); continue; }
    const id = String(exercise['id']);
    if (!integer(exercise['assessmentRevision'])) errors.push(`${id}: assessmentRevision должен быть положительным целым.`);
    const lesson = lessons.find(l => object(l) && l['id'] === exercise['lessonId']);
    if (!object(lesson) || !Array.isArray(lesson['exerciseIds']) || !lesson['exerciseIds'].includes(id)) errors.push(`${id}: отсутствует обратная связь с уроком.`);
    if (!safeRelativePath(exercise['workspacePath']) || !String(exercise['workspacePath']).startsWith('practice/')) errors.push(`${id}: неверный путь практики.`);
    if (!strings(exercise['editablePaths']) || !exercise['editablePaths'].length || !exercise['editablePaths'].every(safeRelativePath)) errors.push(`${id}: неверные редактируемые пути.`);
    if (!strings(exercise['requiredCheckIds'])) errors.push(`${id}: неверный список проверок.`);
    if (exercise['mode'] === 'automated') {
      if (!Array.isArray(exercise['requiredCheckIds']) || !exercise['requiredCheckIds'].length) errors.push(`${id}: автоматическому упражнению нужны обязательные проверки.`);
      if (!targetKeys.includes(String(exercise['targetKey']))) errors.push(`${id}: неизвестный targetKey.`);
    } else if (exercise['mode'] !== 'manual') errors.push(`${id}: неизвестный способ проверки.`);
  }
  const visited = new Set<string>(), visiting = new Set<string>();
  const visit = (id: string) => {
    if (visiting.has(id)) { errors.push(`Цикл prerequisites у ${id}.`); return; }
    if (visited.has(id)) return;
    visiting.add(id);
    const lesson = lessons.find(l => object(l) && l['id'] === id);
    if (object(lesson) && strings(lesson['prerequisites'])) lesson['prerequisites'].forEach(visit);
    visiting.delete(id); visited.add(id);
  };
  lessons.filter(object).forEach(lesson => visit(String(lesson['id'])));
  return result<Curriculum>(value, errors);
}

function checkReport(value: unknown, curriculum: Curriculum, historical: boolean): ValidationResult<AssessmentReport> {
  const errors: string[] = [];
  if (!object(value) || value['schemaVersion'] !== 1) return { ok: false, errors: ['Неподдерживаемая версия отчёта: ожидается schemaVersion 1.'] };
  const exercise = curriculum.exercises.find(item => item.id === value['exerciseId']);
  if (!exercise || exercise.mode !== 'automated') errors.push('Неизвестное автоматическое упражнение.');
  if (!integer(value['assessmentRevision']) || (exercise && (historical ? Number(value['assessmentRevision']) > exercise.assessmentRevision : value['assessmentRevision'] !== exercise.assessmentRevision))) errors.push('Редакция задания не совпадает: запустите текущую проверку.');
  if (!text(value['runId']) || !/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(value['runId'])) errors.push('Некорректный runId: нужен UUID.');
  if (!date(value['finishedAt'])) errors.push('finishedAt должен быть датой ISO с часовым поясом.');
  if (!['passed', 'failed', 'error', 'interrupted'].includes(String(value['outcome']))) errors.push('Неизвестный исход запуска.');
  if (!Array.isArray(value['checks'])) return { ok: false, errors: [...errors, 'В отчёте нужен список checks.'] };
  const seen = new Set<string>();
  for (const check of value['checks']) {
    if (!object(check) || !text(check['id']) || !text(check['message']) || !['passed', 'failed', 'skipped'].includes(String(check['status']))) { errors.push('Повреждена запись проверки.'); continue; }
    if (seen.has(check['id'])) errors.push(`Повторяющийся ID проверки ${check['id']}.`);
    seen.add(check['id']);
    if (exercise && !exercise.requiredCheckIds.includes(check['id']) && !(historical && Number(value['assessmentRevision']) < exercise.assessmentRevision)) errors.push(`Неизвестная проверка ${check['id']}.`);
  }
  if (value['outcome'] === 'passed') {
    if (!value['checks'].length || value['checks'].some(check => !object(check) || check['status'] !== 'passed')) errors.push('Успех требует непустого набора пройденных проверок.');
    if (exercise && !(historical && Number(value['assessmentRevision']) < exercise.assessmentRevision)) for (const id of exercise.requiredCheckIds) if (!value['checks'].some(check => object(check) && check['id'] === id && check['status'] === 'passed')) errors.push(`Не пройдена обязательная проверка ${id}.`);
  }
  return result<AssessmentReport>(value, errors);
}
export function validateReport(value: unknown, curriculum: Curriculum): ValidationResult<AssessmentReport> { return checkReport(value, curriculum, false); }
export function validateProgress(value: unknown, curriculum: Curriculum): ValidationResult<ProgressSnapshot> {
  if (!object(value) || value['schemaVersion'] !== 1) return { ok: false, errors: ['Неподдерживаемая версия прогресса: ожидается schemaVersion 1.'] };
  if (!object(value['lessonRecords']) || !Array.isArray(value['attempts'])) return { ok: false, errors: ['Повреждены lessonRecords или attempts.'] };
  const errors: string[] = [];
  for (const [id, record] of Object.entries(value['lessonRecords'])) {
    if (!curriculum.lessons.some(lesson => lesson.id === id) || !object(record)) { errors.push(`Неизвестный или повреждённый урок ${id}.`); continue; }
    for (const field of ['startedAt', 'readAt', 'masteredAt']) if (record[field] !== undefined && !(field === 'masteredAt' && record[field] === null) && !date(record[field])) errors.push(`${id}: неверная дата ${field}.`);
    if (record['practiceMode'] !== undefined && !['independent', 'guided'].includes(String(record['practiceMode']))) errors.push(`${id}: неизвестный уровень самостоятельности.`);
    if (record['reviews'] !== undefined && (!Array.isArray(record['reviews']) || !record['reviews'].every(review => object(review) && date(review['at']) && ['remembered', 'repeat'].includes(String(review['result']))))) errors.push(`${id}: повреждены результаты повторения.`);
    if (Object.keys(record).some(key => !['startedAt', 'readAt', 'practiceMode', 'masteredAt', 'reviews'].includes(key))) errors.push(`${id}: неизвестное поле ручной записи.`);
  }
  const seen = new Map<string, AssessmentReport>();
  for (const attempt of value['attempts']) {
    const validation = checkReport(attempt, curriculum, true);
    if (!validation.ok) errors.push(...validation.errors);
    else if (seen.has(validation.value.runId) && !equal(seen.get(validation.value.runId), validation.value)) errors.push(`Конфликт содержимого runId ${validation.value.runId}.`);
    else seen.set(validation.value.runId, validation.value);
  }
  return result<ProgressSnapshot>(value, errors);
}
export function emptyProgress(): ProgressSnapshot { return { schemaVersion: 1, lessonRecords: {}, attempts: [] }; }
export function mergeProgress(current: ProgressSnapshot, incoming: ProgressSnapshot): MergePreview {
  const snapshot = structuredClone(current), conflicts: MergePreview['conflicts'] = [];
  for (const [lessonId, record] of Object.entries(incoming.lessonRecords)) {
    const local = snapshot.lessonRecords[lessonId];
    if (!local) { snapshot.lessonRecords[lessonId] = structuredClone(record); continue; }
    if (Object.keys(record).some(key => local[key as keyof LessonRecord] !== undefined && !equal(local[key as keyof LessonRecord], record[key as keyof LessonRecord]))) conflicts.push({ lessonId, local: structuredClone(local), incoming: structuredClone(record) });
    else snapshot.lessonRecords[lessonId] = { ...local, ...structuredClone(record) };
  }
  const attempts = new Map(snapshot.attempts.map(attempt => [attempt.runId, attempt]));
  for (const attempt of incoming.attempts) {
    const local = attempts.get(attempt.runId);
    if (local && !equal(local, attempt)) throw new Error(`Конфликт содержимого runId ${attempt.runId}; импорт отменён.`);
    if (!local) { const copy = structuredClone(attempt); snapshot.attempts.push(copy); attempts.set(copy.runId, copy); }
  }
  snapshot.attempts.sort((a, b) => Date.parse(a.finishedAt) - Date.parse(b.finishedAt));
  return { snapshot, conflicts };
}
export function recommendNext(curriculum: Curriculum, progress: ProgressSnapshot): LessonMeta | null {
  const ready = curriculum.lessons.filter(lesson => lesson.readiness === 'ready').sort((a, b) => a.week - b.week || a.order - b.order);
  const unfinished = ready.filter(lesson => !progress.lessonRecords[lesson.id]?.masteredAt);
  const repeat = ready.find(lesson => [...(progress.lessonRecords[lesson.id]?.reviews ?? [])].sort((a, b) => Date.parse(a.at) - Date.parse(b.at)).at(-1)?.result === 'repeat');
  return repeat ?? unfinished.find(lesson => progress.lessonRecords[lesson.id]?.startedAt) ?? unfinished.find(lesson => lesson.prerequisites.every(id => progress.lessonRecords[id]?.masteredAt)) ?? null;
}
export function getReviewDue(curriculum: Curriculum, progress: ProgressSnapshot, now: Date): LessonMeta[] {
  return curriculum.lessons.filter(lesson => {
    const record = progress.lessonRecords[lesson.id];
    if (lesson.readiness !== 'ready' || !record?.masteredAt) return false;
    const reviews = [...(record.reviews ?? [])].sort((a, b) => Date.parse(a.at) - Date.parse(b.at));
    if (reviews.at(-1)?.result === 'repeat') return true;
    const mastered = Date.parse(record.masteredAt);
    return [2, 7].some(days => { const due = mastered + days * 86400000; return now.getTime() >= due && !reviews.some(review => review.result === 'remembered' && Date.parse(review.at) >= due); });
  });
}
