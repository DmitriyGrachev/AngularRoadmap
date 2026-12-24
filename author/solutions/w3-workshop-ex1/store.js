const NEXT = { OPEN: 'IN_PROGRESS', IN_PROGRESS: 'DONE', DONE: 'OPEN' };

export class IssueStore {
  #key;
  #issues;
  #listeners = new Set();

  constructor(key, initial) {
    this.#key = key;
    this.#issues = this.#read() ?? [...initial];
  }

  get issues() {
    return [...this.#issues];
  }

  add({ title, priority }) {
    const text = title.trim();
    if (text === '') throw new Error('Введите тему');
    if (text.length > 80) throw new Error('Тема не длиннее 80 символов');
    const last = Math.max(0, ...this.#issues.map(issue => Number(issue.id)));
    this.#change([...this.#issues, { id: String(last + 1), title: text, status: 'OPEN', priority }]);
  }

  advance(id) {
    this.#change(this.#issues.map(issue => issue.id === id ? { ...issue, status: NEXT[issue.status] } : issue));
  }

  subscribe(listener) {
    this.#listeners.add(listener);
    return () => { this.#listeners.delete(listener); };
  }

  #change(issues) {
    this.#issues = issues;
    localStorage.setItem(this.#key, JSON.stringify(issues));
    for (const listener of [...this.#listeners]) listener(this.issues);
  }

  #read() {
    try {
      const value = JSON.parse(localStorage.getItem(this.#key));
      return Array.isArray(value) ? value : null;
    } catch {
      return null;
    }
  }
}
