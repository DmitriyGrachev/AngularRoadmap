// Запуск из корня курса: node practice/foundations/w3-05-ex1/examples.mjs
class Meter {
  #value;                              // доступно только внутри класса

  constructor(name, start = 0) {
    this.name = name;
    this.#value = start;
  }

  get value() { return this.#value; }  // читается как поле: meter.value

  add(amount) {
    if (amount < 0) throw new Error(`${this.name}: показание не уменьшается`);
    this.#value += amount;
    return this;                       // позволяет писать цепочку вызовов
  }

  addOne = () => this.add(1);          // стрелка запоминает this создания
}

class LimitedMeter extends Meter {
  constructor(name, limit) {
    super(name);                       // сначала строит часть родителя
    this.limit = limit;
  }

  add(amount) {
    if (this.value + amount > this.limit) throw new Error(`${this.name}: предел ${this.limit}`);
    return super.add(amount);
  }
}

const water = new Meter('Вода', 10);
console.log(water.add(5).add(2).value);

// Метод отделили от объекта: this потерян. Стрелка-поле его помнит.
const { add, addOne } = water;
try { add(1); } catch (error) { console.log(error.constructor.name); }
console.log(addOne().value);

const gas = new LimitedMeter('Газ', 3);
gas.addOne();
console.log(gas instanceof Meter, gas.value, Object.keys(gas));
try { gas.add(9); } catch (error) { console.log(error.message); }

// Метод add один на все объекты и лежит в прототипе, addOne — свой у каждого.
console.log(water.add === new Meter('Свет').add, water.addOne === new Meter('Свет').addOne);
