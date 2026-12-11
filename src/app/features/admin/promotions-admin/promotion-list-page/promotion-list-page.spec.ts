import { ComponentFixture, TestBed } from '@angular/core/testing';

import { PromotionListPage } from './promotion-list-page';

describe('PromotionListPage', () => {
  let component: PromotionListPage;
  let fixture: ComponentFixture<PromotionListPage>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [PromotionListPage],
    }).compileComponents();

    fixture = TestBed.createComponent(PromotionListPage);
    component = fixture.componentInstance;
    await fixture.whenStable();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
