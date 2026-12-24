import { HttpClientTestingModule } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { beforeEach, describe, expect, it } from 'vitest';
import { QueueStoreService } from './queue-store.service';

describe('QueueStoreService', () => {
  let service: QueueStoreService;

  beforeEach(() => {
    TestBed.configureTestingModule({ imports: [HttpClientTestingModule], providers: [QueueStoreService] });
    service = TestBed.inject(QueueStoreService);
  });

  it('should be created', () => {
    expect(service).toBeTruthy();
  });
});
