import { TestBed } from '@angular/core/testing';

import { MoneyPipe } from './money-pipe';

describe('MoneyPipe', () => {
  let service: MoneyPipe;

  beforeEach(() => {
    TestBed.configureTestingModule({});
    service = TestBed.inject(MoneyPipe);
  });

  it('should be created', () => {
    expect(service).toBeTruthy();
  });
});
