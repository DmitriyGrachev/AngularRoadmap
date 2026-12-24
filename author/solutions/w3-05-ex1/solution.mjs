export class IssueStore {
  #issues;
  #history = [];
  #listeners = new Set();
  #nextNumber = 1;

  constructor(issues = []) {
    this.#issues = [...issues];
  }

  get issues() {
    return [...this.#issues];
  }

  add(title) {
    const text = title.trim();
    if (text === '') throw new Error('Тема не может быть пустой');
    const issue = { id: `NEW-${this.#nextNumber}`, title: text, status: 'OPEN' };
    this.#nextNumber += 1;
    this.#change([...this.#issues, issue]);
    return issue;
  }

  complete(id) {
    const issue = this.#issues.find(item => item.id === id);
    if (!issue) throw new Error(`Заявка ${id} не найдена`);
    if (issue.status === 'DONE') return;
    this.#change(this.#issues.map(item => item.id === id ? { ...item, status: 'DONE' } : item));
  }

  undo = () => {
    if (this.#history.length === 0) return;
    this.#issues = this.#history.pop();
    this.#notify();
  };

  subscribe(listener) {
    this.#listeners.add(listener);
    return () => { this.#listeners.delete(listener); };
  }

  #change(issues) {
    this.#history.push(this.#issues);
    this.#issues = issues;
    this.#notify();
  }

  #notify() {
    for (const listener of [...this.#listeners]) listener(this.issues);
  }
}

export class LoggedStore extends IssueStore {
  log = [];

  complete(id) {
    super.complete(id);
    this.log.push(id);
  }
}
