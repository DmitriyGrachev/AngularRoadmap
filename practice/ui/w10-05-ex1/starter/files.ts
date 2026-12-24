import { HttpClient } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { EMPTY, type Observable } from 'rxjs';
import type { Download, StoredFile, UploadStep } from './models';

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
    return EMPTY; // TODO: POST /api/files, поле формы file, события отправки
  }

  /** Имя берёт из ответа. Отказ отдаёт с обычным, читаемым телом. */
  download(url: string): Observable<Download> {
    return EMPTY; // TODO: Blob вместе с заголовками ответа
  }
}
