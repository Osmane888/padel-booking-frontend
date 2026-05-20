import { ComponentFixture, TestBed } from '@angular/core/testing';
import { SiteDatePickerComponent } from './site-date-picker';

describe('SiteDatePickerComponent', () => {
  let component: SiteDatePickerComponent;
  let fixture: ComponentFixture<SiteDatePickerComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [SiteDatePickerComponent],
    }).compileComponents();

    fixture = TestBed.createComponent(SiteDatePickerComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
