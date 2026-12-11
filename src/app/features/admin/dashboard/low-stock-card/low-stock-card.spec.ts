import { ComponentFixture, TestBed } from '@angular/core/testing';

import { LowStockCard } from './low-stock-card';

describe('LowStockCard', () => {
  let component: LowStockCard;
  let fixture: ComponentFixture<LowStockCard>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [LowStockCard],
    }).compileComponents();

    fixture = TestBed.createComponent(LowStockCard);
    component = fixture.componentInstance;
    await fixture.whenStable();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
