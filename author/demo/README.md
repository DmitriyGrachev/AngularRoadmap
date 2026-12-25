# Готовый трекер

Последний этап трекера в авторском исполнении. Нужен, чтобы увидеть, к чему идёт ваше приложение, или сравнить поведение, когда своё уже готово.

Сервер тоже готовый, на Spring. Ваших файлов он не трогает: собирается отдельно, в `.cache/spring-demo`. Нужен JDK 21, первый запуск занимает несколько минут.

```powershell
npm.cmd run practice:spring -- demo
```

Во втором окне терминала:

```powershell
npm.cmd run practice:demo
```

Адрес — `http://127.0.0.1:4303`, вход — `olga` / `olga123` или `ivan` / `ivan123`. Исходники лежат в `author/solutions/w19-workshop-ex1/src`, прежние этапы — рядом: `w8-workshop-ex1`, `w9-workshop-ex1`, `w11-workshop-ex1`, `w13-05-ex1`, `w13-workshop-ex1`, `w14-workshop-ex1`, `w15-workshop-ex1`, `w16-workshop-ex1`, `w17-workshop-ex1`, `w18-workshop-ex1`. Ваше приложение в `practice/issue-tracker` этот пример не использует.
