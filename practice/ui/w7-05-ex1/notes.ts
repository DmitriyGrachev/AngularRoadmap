// Готовый файл: данные и «сервер», который отвечает не сразу.
export interface Note {
  id: number;
  text: string;
}

/** Предельная длина заметки. */
export const LIMIT = 140;
/** Имя, под которым хранится черновик. */
export const DRAFT_KEY = 'notes.draft';

let last = 0;

export async function saveNote(text: string): Promise<Note> {
  await new Promise(resolve => setTimeout(resolve, 400));
  return { id: ++last, text };
}
