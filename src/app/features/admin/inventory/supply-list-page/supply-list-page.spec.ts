import { ComponentFixture, TestBed } from '@angular/core/testing';

import { SupplyListPage } from './supply-list-page';

describe('SupplyListPage', () => {
  let component: SupplyListPage;
  let fixture: ComponentFixture<SupplyListPage>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [SupplyListPage],
    }).compileComponents();

    fixture = TestBed.createComponent(SupplyListPage);
    component = fixture.componentInstance;
    await fixture.whenStable();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
