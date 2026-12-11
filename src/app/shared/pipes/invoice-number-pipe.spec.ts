import { TestBed } from '@angular/core/testing';

import { InvoiceNumberPipe } from './invoice-number-pipe';

describe('InvoiceNumberPipe', () => {
  let service: InvoiceNumberPipe;

  beforeEach(() => {
    TestBed.configureTestingModule({});
    service = TestBed.inject(InvoiceNumberPipe);
  });

  it('should be created', () => {
    expect(service).toBeTruthy();
  });
});
