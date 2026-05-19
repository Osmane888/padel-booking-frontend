import { Component, computed, effect, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ActivatedRoute, Router } from '@angular/router';
import { map, switchMap } from 'rxjs/operators';
import { combineLatest, of } from 'rxjs';
import { toObservable, toSignal } from '@angular/core/rxjs-interop';

import { CourtService } from '../../../core/services/court.service';
import { ClubService } from '../../../core/services/club.service';
import { ReservationService } from '../../../core/services/reservation-service';
import { UserService } from '../../../core/services/user-service';
import { AvailabilityApiService } from '../../../core/services/availability-api.service';
import { SiteDatePickerComponent } from '../../../shared/components/site-date-picker/site-date-picker';

import { SlotList, SlotItem } from '../components/slot-list/slot-list';
import { getTodayIso } from '../../../core/utils/date.utils';

@Component({
  selector: 'app-court-detail-page',
  standalone: true,
  imports: [CommonModule, SlotList, SiteDatePickerComponent],
  templateUrl: './court-detail-page.html',
})
export class CourtDetailPage {
  private router = inject(Router);
  private route = inject(ActivatedRoute);
  private courtService = inject(CourtService);
  private clubService = inject(ClubService);
  private reservationService = inject(ReservationService);
  private userService = inject(UserService);
  private availabilityApiService = inject(AvailabilityApiService);

  errorMessage = signal('');

  clubId = toSignal(
    this.route.paramMap.pipe(map(pm => Number(pm.get('clubId') ?? pm.get('id') ?? 0))),
    { initialValue: 0 }
  );

  courtId = toSignal(
    this.route.paramMap.pipe(map(pm => Number(pm.get('courtId') ?? 0))),
    { initialValue: 0 }
  );

  selectedDate = signal<string>(
    this.route.snapshot.queryParamMap.get('date') ?? getTodayIso()
  );

  selectedTimeFromUrl = toSignal(
    this.route.queryParamMap.pipe(map(q => (q.get('time') ?? '').trim())),
    { initialValue: this.route.snapshot.queryParamMap.get('time') ?? '' }
  );

  selectedSlot = signal<SlotItem | null>(null);
  showConfirmModal = signal(false);
  matchVisibility = signal<'PUBLIC' | 'PRIVATE'>('PRIVATE');

  availability = toSignal(
    combineLatest([
      toObservable(this.clubId),
      toObservable(this.selectedDate),
    ]).pipe(
      switchMap(([clubId, date]) => {
        if (!clubId || !date) {
          return of(null);
        }
        return this.availabilityApiService.getSiteAvailability(clubId, date);
      })
    ),
    { initialValue: null }
  );

  constructor() {
    effect(() => {
      const slots = this.slots();
      const timeFromUrl = this.selectedTimeFromUrl();
      const currentSelection = this.selectedSlot();

      if (!slots.length) {
        if (currentSelection !== null) {
          this.selectedSlot.set(null);
        }
        return;
      }

      if (currentSelection && slots.some(slot => slot.time === currentSelection.time && slot.isAvailable)) {
        return;
      }

      const selectedFromUrl = slots.find(slot => slot.time === timeFromUrl && slot.isAvailable) ?? null;
      this.selectedSlot.set(selectedFromUrl);
    });
  }

  club = computed(() => this.clubService.getClubById(this.clubId()));
  clubName = computed(() => this.availability()?.siteName ?? this.club()?.name ?? '—');
  clubLocation = computed(() => this.club()?.location ?? '—');

  court = computed(() => {
    const clubId = this.clubId();
    const courtId = this.courtId();
    if (!clubId || !courtId) return undefined;
    return this.courtService.getCourtById(clubId, courtId);
  });

  courtName = computed(() => this.court()?.name ?? '—');
  courtType = computed(() => this.court()?.type ?? 'indoor');

  matchTotal = computed<number>(() => 60);
  pricePerPlayer = computed<number>(() => Number((this.matchTotal() / 4).toFixed(2)));
  totalPrice = computed(() => this.pricePerPlayer());

  isClosed = computed(() => this.availability()?.closed ?? false);
  closureReason = computed(() => this.availability()?.closureReason ?? null);

  availabilitySlots = computed(() => this.availability()?.slots ?? []);

  availableTimes = computed<string[]>(() =>
    this.availabilitySlots().map(slot => slot.time)
  );

  slots = computed<SlotItem[]>(() => {
    if (this.isClosed()) return [];

    const currentCourtId = this.courtId();
    if (!currentCourtId) return [];

    return this.availabilitySlots().map(slot => ({
      time: slot.time,
      isAvailable: slot.availableCourts.some(court => court.id === currentCourtId),
    }));
  });

  privateMatchDisabled = computed(() => this.isSameDay(this.selectedDate()));

  private isSameDay(dateIso: string): boolean {
    if (!dateIso) return false;

    const now = new Date();
    const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    const target = new Date(`${dateIso}T00:00:00`);

    if (Number.isNaN(target.getTime())) return false;

    const targetDay = new Date(target.getFullYear(), target.getMonth(), target.getDate());
    return targetDay.getTime() === today.getTime();
  }

  private enforceVisibilityRules(): void {
    if (this.isSameDay(this.selectedDate()) && this.matchVisibility() === 'PRIVATE') {
      this.matchVisibility.set('PUBLIC');
    }
  }

  setMatchVisibility(value: 'PUBLIC' | 'PRIVATE') {
    if (value === 'PRIVATE' && this.isSameDay(this.selectedDate())) {
      this.matchVisibility.set('PUBLIC');
      this.errorMessage.set('Le match privé n’est pas autorisé pour une réservation le jour même.');
      return;
    }

    this.errorMessage.set('');
    this.matchVisibility.set(value);
  }

  backToCourts() {
    this.router.navigate(['/terrain', this.clubId()], {
      queryParams: {
        date: this.selectedDate(),
      },
    });
  }

  onDateChange(valueOrEvent: string | Event) {
    this.errorMessage.set('');

    const value =
      typeof valueOrEvent === 'string'
        ? valueOrEvent
        : (valueOrEvent.target as HTMLInputElement).value;

    const date = value || getTodayIso();
    this.selectedDate.set(date);
    this.selectedSlot.set(null);
    this.enforceVisibilityRules();

    this.router.navigate([], {
      relativeTo: this.route,
      queryParams: {
        date,
        time: null,
      },
      queryParamsHandling: 'merge',
    });
  }

  select(slot: SlotItem) {
    this.errorMessage.set('');
    if (!slot.isAvailable) return;

    this.selectedSlot.set(slot);

    this.router.navigate([], {
      relativeTo: this.route,
      queryParams: {
        date: this.selectedDate(),
        time: slot.time,
      },
      queryParamsHandling: 'merge',
    });
  }

  confirm() {
    this.errorMessage.set('');

    if (this.isClosed()) {
      this.errorMessage.set('Le site est fermé pour cette date.');
      return;
    }

    if (!this.selectedSlot()) {
      this.errorMessage.set('Sélectionne un créneau avant de continuer.');
      return;
    }

    if (this.isSameDay(this.selectedDate()) && this.matchVisibility() === 'PRIVATE') {
      this.errorMessage.set('Le match privé n’est pas autorisé pour une réservation le jour même.');
      return;
    }

    this.showConfirmModal.set(true);
  }

  closeConfirm() {
    this.showConfirmModal.set(false);
  }

  nextHourLabel(time: string): string {
    if (!time) return '—';

    const [hourStr, minuteStr] = time.split(':');
    const hour = Number(hourStr);
    const minute = Number(minuteStr);

    if (Number.isNaN(hour) || Number.isNaN(minute)) {
      return '—';
    }

    const start = new Date();
    start.setHours(hour, minute, 0, 0);
    start.setMinutes(start.getMinutes() + 90);

    const endHour = String(start.getHours()).padStart(2, '0');
    const endMinute = String(start.getMinutes()).padStart(2, '0');

    return `${endHour}:${endMinute}`;
  }

  validateReservation() {
    this.errorMessage.set('');

    const slot = this.selectedSlot();
    if (!slot) {
      this.errorMessage.set('Sélectionne un créneau avant de valider.');
      return;
    }

    if (this.isSameDay(this.selectedDate()) && this.matchVisibility() === 'PRIVATE') {
      this.showConfirmModal.set(false);
      this.errorMessage.set('Le match privé n’est pas autorisé pour une réservation le jour même.');
      return;
    }

    const currentClub = this.club();
    const currentUser = this.userService.currentUser();

    if (currentUser && currentClub) {
      const result = this.reservationService.canUserReserveClub({
        matricule: currentUser.matricule,
        userSiteName: currentUser.siteName,
        clubName: currentClub.name,
        reservationDate: this.selectedDate(),
      });

      if (!result.allowed) {
        this.showConfirmModal.set(false);
        this.errorMessage.set(result.message);
        return;
      }
    }

    this.showConfirmModal.set(false);

    this.router.navigate(['/reservation'], {
      queryParams: {
        clubId: this.clubId(),
        courtId: this.courtId(),
        clubName: this.clubName(),
        courtName: this.courtName(),
        time: slot.time,
        date: this.selectedDate(),
        total: this.totalPrice(),
        siteName: this.clubName(),
        visibility: this.matchVisibility(),
      },
    });
  }

  goHome() {
    this.router.navigate(['/home']);
  }
}
