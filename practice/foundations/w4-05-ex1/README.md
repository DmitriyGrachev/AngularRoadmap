# Почините мини-проект

Урок w4-05. Проект из трёх модулей не собирается, а его тесты не запускаются. В нём пять дефектов. `build.mjs`, `src/index.html`, `src/issues.js`, `src/format.test.js` и `src/styles.css` исправны.

Редактируйте `package.json`, `src/main.js`, `src/issue-list.js`, `src/format.js`. Меняйте только сломанное: логику переписывать не нужно.

```powershell
npm.cmd --prefix practice/foundations/w4-05-ex1 run build
npm.cmd --prefix practice/foundations/w4-05-ex1 run test
```

`--prefix` говорит npm, в какой папке лежит нужный `package.json`. После каждой правки запускайте команду снова: следующий дефект виден только после исправления предыдущего.

Условия:

1. Оба модуля Node и браузера — ES-модули: `import` и `export`, без `require` и `module.exports`.
2. Имена файлов в `import` совпадают с настоящими буква в букву. Windows прощает другой регистр, сервер сборки — нет.
3. Сборка проходит **без предупреждений**, страница показывает «Всего: 3 заявки» и список.
4. Команда `test` находит и проходит два готовых теста.

```powershell
npm.cmd run learn -- check w4-05-ex1
```

Собранная страница при работающем `npm.cmd run practice:web`: [dist/index.html](http://127.0.0.1:4301/foundations/w4-05-ex1/dist/index.html). Папку `dist` создаёт сборка, в git она не попадает.

Пример к уроку: `node practice/foundations/w4-05-ex1/examples.mjs`. Исходный вариант — в `starter/`.
