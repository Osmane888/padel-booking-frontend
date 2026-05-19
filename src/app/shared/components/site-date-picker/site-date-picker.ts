import {
  CommonModule,
} from '@angular/common';
import {
  Component,
  ElementRef,
  EventEmitter,
  HostListener,
  Input,
  OnChanges,
  Output,
  SimpleChanges,
  computed,
  inject,
  signal,
} from '@angular/core';
import {
  AvailabilityApiService,
  SiteCalendarDayDTO,
  SiteCalendarResponseDTO,
} from '../../../core/services/availability-api.service';

type CalendarCell = {
  iso: string | null;
  label: string;
  date: Date | null;
  isSelected: boolean;
  isToday: boolean;
  isClosed: boolean;
  isDisabled: boolean;
  closureReason: string | null;
};

@Component({
  selector: 'app-site-date-picker',
  standalone: true,
  imports: [CommonModule],
  templateUrl: './site-date-picker.html',
})
export class SiteDatePickerComponent implements OnChanges {
  private availabilityApiService = inject(AvailabilityApiService);
  private elementRef = inject(ElementRef<HTMLElement>);

  @Input() siteId: number | null = null;
  @Input() selectedDate = '';
  @Output() selectedDateChange = new EventEmitter<string>();

  readonly weekDays = ['L', 'M', 'M', 'J', 'V', 'S', 'D'];

  isOpen = signal(false);
  selectedValue = signal<Date | null>(null);
  visibleMonth = signal<Date>(this.startOfMonth(new Date()));

  calendarByMonth = signal<Record<string, SiteCalendarResponseDTO>>({});
  private loadingKeys = new Set<string>();

  displayValue = computed(() => {
    const value = this.selectedValue();
    if (!value) return '';
    return this.formatDisplayDate(value);
  });

  monthLabel = computed(() => {
    const raw = new Intl.DateTimeFormat('fr-BE', {
      month: 'long',
      year: 'numeric',
    }).format(this.visibleMonth());

    return raw.charAt(0).toUpperCase() + raw.slice(1);
  });

  cells = computed<CalendarCell[]>(() => {
    const monthStart = this.visibleMonth();
    const year = monthStart.getFullYear();
    const month = monthStart.getMonth();

    const firstDay = new Date(year, month, 1);
    const daysInMonth = new Date(year, month + 1, 0).getDate();

    const mondayIndex = (firstDay.getDay() + 6) % 7;
    const items: CalendarCell[] = [];

    for (let i = 0; i < mondayIndex; i++) {
      items.push({
        iso: null,
        label: '',
        date: null,
        isSelected: false,
        isToday: false,
        isClosed: false,
        isDisabled: true,
        closureReason: null,
      });
    }

    for (let day = 1; day <= daysInMonth; day++) {
      const date = new Date(year, month, day);
      const iso = this.toIsoDate(date);
      const status = this.getDayStatus(date);

      const isClosed = status?.closed ?? false;
      const isPast = this.isPastDate(date);
      const isDisabled = isPast || isClosed;
      const isSelected = this.selectedDate === iso;
      const isToday = this.isSameDay(date, new Date());

      items.push({
        iso,
        label: String(day),
        date,
        isSelected,
        isToday,
        isClosed,
        isDisabled,
        closureReason: status?.closureReason ?? null,
      });
    }

    while (items.length % 7 !== 0) {
      items.push({
        iso: null,
        label: '',
        date: null,
        isSelected: false,
        isToday: false,
        isClosed: false,
        isDisabled: true,
        closureReason: null,
      });
    }

    return items;
  });

  ngOnChanges(changes: SimpleChanges): void {
    if (changes['selectedDate']) {
      if (this.selectedDate) {
        const date = new Date(`${this.selectedDate}T00:00:00`);
        this.selectedValue.set(date);
        this.visibleMonth.set(this.startOfMonth(date));
      } else {
        this.selectedValue.set(null);
        this.visibleMonth.set(this.startOfMonth(new Date()));
      }
    }

    if (changes['siteId'] || changes['selectedDate']) {
      this.loadCurrentMonth();
    }
  }

  @HostListener('document:click', ['$event'])
  onDocumentClick(event: MouseEvent) {
    if (!this.elementRef.nativeElement.contains(event.target as Node)) {
      this.isOpen.set(false);
    }
  }

  toggleCalendar() {
    this.isOpen.update(value => !value);

    if (this.isOpen()) {
      this.loadCurrentMonth();
    }
  }

  previousMonth() {
    const current = this.visibleMonth();
    const previous = new Date(current.getFullYear(), current.getMonth() - 1, 1);
    this.visibleMonth.set(previous);
    this.loadMonth(previous);
  }

  nextMonth() {
    const current = this.visibleMonth();
    const next = new Date(current.getFullYear(), current.getMonth() + 1, 1);
    this.visibleMonth.set(next);
    this.loadMonth(next);
  }

  selectDate(cell: CalendarCell) {
    if (!cell.iso || cell.isDisabled) return;

    this.selectedValue.set(new Date(`${cell.iso}T00:00:00`));
    this.selectedDateChange.emit(cell.iso);
    this.isOpen.set(false);
  }

  private loadCurrentMonth() {
    this.loadMonth(this.visibleMonth());
  }

  private loadMonth(date: Date) {
    if (!this.siteId) return;

    const key = this.getMonthKey(date);
    if (this.calendarByMonth()[key]) return;
    if (this.loadingKeys.has(key)) return;

    this.loadingKeys.add(key);

    const year = date.getFullYear();
    const month = date.getMonth() + 1;

    this.availabilityApiService.getSiteCalendar(this.siteId, year, month).subscribe({
      next: (calendar) => {
        this.loadingKeys.delete(key);

        if (!calendar) return;

        this.calendarByMonth.update(state => ({
          ...state,
          [key]: calendar,
        }));
      },
      error: () => {
        this.loadingKeys.delete(key);
      },
    });
  }

  private getDayStatus(date: Date): SiteCalendarDayDTO | null {
    if (!this.siteId) return null;

    const key = this.getMonthKey(date);
    const calendar = this.calendarByMonth()[key];
    if (!calendar) return null;

    const iso = this.toIsoDate(date);
    return calendar.days.find(day => day.date === iso) ?? null;
  }

  private getMonthKey(date: Date): string {
    return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`;
  }

  private toIsoDate(date: Date): string {
    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, '0');
    const day = String(date.getDate()).padStart(2, '0');
    return `${year}-${month}-${day}`;
  }

  private formatDisplayDate(date: Date): string {
    const day = String(date.getDate()).padStart(2, '0');
    const month = String(date.getMonth() + 1).padStart(2, '0');
    const year = date.getFullYear();
    return `${day}/${month}/${year}`;
  }

  private startOfMonth(date: Date): Date {
    return new Date(date.getFullYear(), date.getMonth(), 1);
  }

  private isPastDate(date: Date): boolean {
    const today = new Date();
    const todayOnly = new Date(today.getFullYear(), today.getMonth(), today.getDate());
    const candidate = new Date(date.getFullYear(), date.getMonth(), date.getDate());
    return candidate < todayOnly;
  }

  private isSameDay(a: Date, b: Date): boolean {
    return (
      a.getFullYear() === b.getFullYear() &&
      a.getMonth() === b.getMonth() &&
      a.getDate() === b.getDate()
    );
  }
}
