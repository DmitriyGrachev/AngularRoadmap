// Готовый файл: итог занятия w10-05.
import { HttpClient, HttpEventType, HttpResponse } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { catchError, filter, map, type Observable } from 'rxjs';
import type { Download, StoredFile, UploadStep } from './models';
import { nameFrom, withReadableBody } from './response';

@Injectable({ providedIn: 'root' })
export class Files {
  private readonly http = inject(HttpClient);

  list(): Observable<StoredFile[]> {
    return this.http.get<StoredFile[]>('/api/files');
  }

  remove(id: string): Observable<unknown> {
    return this.http.delete(`/api/files/${id}`);
  }

  /** Сообщает проценты, а последним — сохранённый файл. */
  upload(file: File): Observable<UploadStep> {
    // Content-Type не указываем: браузер сам допишет в него границу между частями.
    const body = new FormData();
    body.append('file', file);
    return this.http.post<StoredFile>('/api/files', body, { reportProgress: true, observe: 'events' }).pipe(
      map((event): UploadStep | null => {
        if (event.type === HttpEventType.UploadProgress) return { kind: 'progress', percent: Math.round(100 * event.loaded / (event.total ?? file.size)) };
        if (event instanceof HttpResponse && event.body) return { kind: 'done', file: event.body };
        return null;
      }),
      filter(step => step !== null),
    );
  }

  /** Имя берёт из ответа. Отказ отдаёт с обычным, читаемым телом. */
  download(url: string): Observable<Download> {
    return this.http.get(url, { responseType: 'blob', observe: 'response' }).pipe(
      map(({ headers, body }) => ({ name: nameFrom(headers.get('Content-Disposition')) ?? 'файл', content: body ?? new Blob() })),
      catchError(withReadableBody),
    );
  }
}
