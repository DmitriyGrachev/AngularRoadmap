// Node не умеет декораторы и поля в конструкторе, поэтому сначала сборка:
//   npx.cmd tsc -p practice/foundations/w5-04-ex1
//   node practice/foundations/w5-04-ex1/dist/examples.js

interface Runnable {
  run(): string;
}

const commands = new Map<string, new () => Runnable>();

/** Фабрика декоратора: возвращает функцию, которая получит класс. */
function Command(name: string) {
  return (type: new () => Runnable) => { commands.set(name, type); };
}

abstract class Greeting implements Runnable {
  constructor(protected readonly who: string) {}

  run(): string {
    return `${this.phrase()}, ${this.who}!`;
  }

  protected abstract phrase(): string;
}

@Command('morning')
class Morning extends Greeting {
  constructor() {
    super('Анна');
  }

  protected override phrase(): string {
    return 'Доброе утро';
  }
}

@Command('evening')
class Evening extends Greeting {
  constructor() {
    super('Борис');
  }

  protected override phrase(): string {
    return 'Добрый вечер';
  }
}

console.log('классы объявлены, команд:', commands.size);
for (const [name, type] of commands) console.log(name, '→', new type().run());

export { Evening, Morning };
