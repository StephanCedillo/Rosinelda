import { ComponentFixture, TestBed } from '@angular/core/testing';

import { StokeBadge } from './stoke-badge';

describe('StokeBadge', () => {
  let component: StokeBadge;
  let fixture: ComponentFixture<StokeBadge>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [StokeBadge],
    }).compileComponents();

    fixture = TestBed.createComponent(StokeBadge);
    component = fixture.componentInstance;
    await fixture.whenStable();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
