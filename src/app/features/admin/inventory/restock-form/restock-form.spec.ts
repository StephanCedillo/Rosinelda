import { ComponentFixture, TestBed } from '@angular/core/testing';

import { RestockForm } from './restock-form';

describe('RestockForm', () => {
  let component: RestockForm;
  let fixture: ComponentFixture<RestockForm>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [RestockForm],
    }).compileComponents();

    fixture = TestBed.createComponent(RestockForm);
    component = fixture.componentInstance;
    await fixture.whenStable();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
