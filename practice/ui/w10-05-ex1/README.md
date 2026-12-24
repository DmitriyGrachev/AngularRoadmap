# Файлы: отправка и скачивание

Урок w10-05. Редактируйте `files.ts`, `save-file.ts` и `upload-file.ts`. Разметка формы, список файлов и кнопка отчёта готовы.

```powershell
npm.cmd run practice:api
```

```powershell
npm.cmd run practice:ui -- w10-05
```

| Что | Обещание |
| --- | --- |
| `Files.upload(file)` | `POST /api/files`, `FormData` с полем `file`. Отдаёт `{ kind: 'progress', percent }`, последним — `{ kind: 'done', file }` |
| `Files.download(url)` | `{ name, content }`: имя из `Content-Disposition`, содержимое — `Blob`. У отказа читаемое тело: `explain(error)` показывает сообщение сервера |
| `saveFile({ name, content })` | Браузер скачивает файл с этим именем. Временный адрес потом освобождён |
| `problemWith(file)` | «Файл пустой.», «Файл больше 5 МБ.» или `null`. Ровно 5 МБ — можно |
| `<upload-file>` | Негодный файл не отправляет, показывает причину. Во время отправки — проценты и «Отменить». После успеха — событие `uploaded`. После отказа — сообщение `explain(error)`. Отмена и уход со страницы прекращают запрос. Тот же файл можно выбрать ещё раз |

```powershell
npm.cmd run learn -- check w10-05-ex1
```

Исходный вариант — в `starter/`.
