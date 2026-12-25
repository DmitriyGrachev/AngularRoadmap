# Выпуск

Одна команда проходит путь от исходников до файла, который можно отдать людям:

```powershell
npm.cmd run practice:release
```

`practice:spring` и `practice:api` перед этим остановите: на порту 8080 запустится проверяемый сервер.

| Шаг | Что останавливает выпуск |
| --- | --- |
| 1. Правила кода | нарушено правило ESLint |
| 2. Тесты трекера | упал ваш `*.spec.ts` |
| 3. Сборка | ошибка в шаблоне или размер больше `budgets` из `angular.json` |
| 4. Тесты сервера | упал тест JUnit |
| 5. Упаковка | Maven не собрал `tracker.jar` |
| 6. Готовый файл в браузере | первые запросы (`smoke.mjs`) или сквозной тест |
| 7. Выпуск | — |

Неудача на любом шаге останавливает всё, в папку выпусков ничего не попадает. Нужен браузер из урока w19-01.

## Что получается

```text
dist/releases/2026-12-25-0606-QDOP5ISM/
  tracker.jar      сервер и страница, проверенные вместе
  maps/            карты исходного кода, наружу их не отдают
```

`QDOP5ISM` — версия страницы, хеш главного файла. Такая же стоит в отчётах о сбоях.

Запустить выпуск, новый или прежний:

```powershell
java -jar dist/releases/2026-12-25-0606-QDOP5ISM/tracker.jar
```

## Отдельные файлы

Первые запросы к работающему серверу, своему или настоящему. Данных они не меняют:

```powershell
node practice/release/smoke.mjs http://127.0.0.1:8080
```

Место из отчёта о сбое — в строку исходного кода:

```powershell
node practice/release/where.mjs main-QDOP5ISM.js:1:5210
```

## На сервере сборки

Команда не полагается на то, что каждый запустит `practice:release` у себя. Его запускает отдельный сервер на каждое изменение, и без зелёного результата изменение не принимают. В GitHub Actions это файл `.github/workflows/release.yml`:

```yaml
on: { push: { branches: [main] } }
jobs:
  release:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v6
      - uses: actions/setup-node@v6
        with: { node-version: 22, cache: npm }
      - uses: actions/setup-java@v5
        with: { distribution: corretto, java-version: 21, cache: maven }
      - run: npm ci
      - run: npx playwright install --with-deps chromium
      - run: npm run practice:release
      - uses: actions/upload-artifact@v6
        with: { name: tracker, path: dist/releases }
```

- Строки `run` в GitLab CI, Jenkins и TeamCity те же, меняется запись вокруг них.
- `npm ci`, а не `npm install`: он ставит ровно то, что записано в `package-lock.json`.
- На Linux команды пишут без `.cmd`.
- Файла в проекте нет, курсу он не нужен. Будете создавать — сверьте номера версий на страницах самих действий.
