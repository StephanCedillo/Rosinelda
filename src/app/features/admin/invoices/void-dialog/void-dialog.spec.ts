import { ComponentFixture, TestBed } from '@angular/core/testing';

import { VoidDialog } from './void-dialog';

describe('VoidDialog', () => {
  let component: VoidDialog;
  let fixture: ComponentFixture<VoidDialog>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [VoidDialog],
    }).compileComponents();

    fixture = TestBed.createComponent(VoidDialog);
    component = fixture.componentInstance;
    await fixture.whenStable();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
