import { ComponentFixture, TestBed } from '@angular/core/testing';

import { SiteDatePicker } from './site-date-picker';

describe('SiteDatePicker', () => {
  let component: SiteDatePicker;
  let fixture: ComponentFixture<SiteDatePicker>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [SiteDatePicker]
    })
    .compileComponents();

    fixture = TestBed.createComponent(SiteDatePicker);
    component = fixture.componentInstance;
    await fixture.whenStable();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
