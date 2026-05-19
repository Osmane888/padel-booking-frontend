import { Component, computed, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ActivatedRoute, Router } from '@angular/router';
import { FormsModule } from '@angular/forms';
import { combineLatest, of } from 'rxjs';
import { switchMap } from 'rxjs/operators';
import { toObservable, toSignal } from '@angular/core/rxjs-interop';

import { ReservationService } from '../../../core/services/reservation-service';
import { UserService } from '../../../core/services/user-service';
import { AvailabilityApiService } from '../../../core/services/availability-api.service';
import { SiteDatePickerComponent } from '../../../shared/components/site-date-picker/site-date-picker';

type MatchVisibility = 'PUBLIC' | 'PRIVATE';
type MemberType = 'GLOBAL' | 'SITE' | 'FREE';

@Component({
  selector: 'app-reservation',
  standalone: true,
  imports: [CommonModule, FormsModule, SiteDatePickerComponent],
  templateUrl: './reservation-page.html',
})
export class ReservationPage {
  private router = inject(Router);
  private route = inject(ActivatedRoute);
  private reservationService = inject(ReservationService);
  private userService = inject(UserService);
  private availabilityApiService = inject(AvailabilityApiService);

  currentUser = this.userService.currentUser;
  errorMessage = signal('');

  selectedClubId = signal(0);
  selectedCourtId = signal(0);

  selectedClubName = signal('');
  selectedCourtName = signal('');
  selectedDate = signal('');
  selectedTime = signal('');
  selectedSiteName = signal('');
  selectedVisibility = signal<MatchVisibility>('PRIVATE');
  totalPrice = signal(60);

  availability = toSignal(
    combineLatest([
      toObservable(this.selectedClubId),
      toObservable(this.selectedDate),
    ]).pipe(
      switchMap(([siteId, date]) => {
        if (!siteId || !date) {
          return of(null);
        }
        return this.availabilityApiService.getSiteAvailability(siteId, date);
      })
    ),
    { initialValue: null }
  );

  availableSlots = computed(() => {
    const availability = this.availability();
    const courtId = this.selectedCourtId();

    if (!availability || availability.closed || !courtId) {
      return [];
    }

    return availability.slots
      .filter(slot => slot.availableCourts.some(court => court.id === courtId))
      .map(slot => slot.time);
  });

  privateMatchDisabled = computed(() => this.isSameDay(this.selectedDate()));
  isClosed = computed(() => this.availability()?.closed ?? false);
  closureReason = computed(() => this.availability()?.closureReason ?? null);

  constructor() {
    this.route.queryParamMap.subscribe(params => {
      this.selectedClubId.set(Number(params.get('clubId') ?? 0));
      this.selectedCourtId.set(Number(params.get('courtId') ?? 0));

      this.selectedClubName.set(params.get('clubName') ?? '');
      this.selectedCourtName.set(params.get('courtName') ?? '');
      this.selectedDate.set(params.get('date') ?? '');
      this.selectedTime.set(params.get('time') ?? '');
      this.selectedSiteName.set(params.get('siteName') ?? params.get('clubName') ?? '');
      this.totalPrice.set(Number(params.get('total') ?? 60));

      const visibility = (params.get('visibility') ?? 'PRIVATE').toUpperCase();
      this.selectedVisibility.set(visibility === 'PUBLIC' ? 'PUBLIC' : 'PRIVATE');

      this.enforceVisibilityRules();
    });

    // si le créneau choisi n’est plus dispo, on le vide
    signalEffect(() => {
      const slots = this.availableSlots();
      const selected = this.selectedTime();

      if (!selected) {
        return;
      }

      if (!slots.includes(selected)) {
        this.selectedTime.set('');
      }
    });
  }

  private getMemberTypeFromMatricule(matricule: string): MemberType {
    const value = String(matricule || '').trim().toUpperCase();
    if (value.startsWith('G')) return 'GLOBAL';
    if (value.startsWith('S')) return 'SITE';
    return 'FREE';
  }

  private getMaxAdvanceDays(memberType: MemberType): number {
    if (memberType === 'GLOBAL') return 21;
    if (memberType === 'SITE') return 14;
    return 5;
  }

  private getDaysBetweenTodayAnd(dateIso: string): number {
    if (!dateIso) return Number.POSITIVE_INFINITY;

    const now = new Date();
    const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    const target = new Date(`${dateIso}T00:00:00`);

    if (Number.isNaN(target.getTime())) return Number.POSITIVE_INFINITY;

    const diffMs = target.getTime() - today.getTime();
    return Math.floor(diffMs / (1000 * 60 * 60 * 24));
  }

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
    if (this.isSameDay(this.selectedDate()) && this.selectedVisibility() === 'PRIVATE') {
      this.selectedVisibility.set('PUBLIC');
    }
  }

  private validateAccess(): string | null {
    const user = this.currentUser();
    if (!user) return null;

    if (this.userService.isBookingBlocked(user.matricule)) {
      return 'Tu ne peux pas réserver pendant 7 jours suite à une annulation ou un match non complété.';
    }

    const memberType = this.getMemberTypeFromMatricule(user.matricule);
    const maxDays = this.getMaxAdvanceDays(memberType);
    const daysAhead = this.getDaysBetweenTodayAnd(this.selectedDate());

    if (daysAhead < 0) {
      return 'La date sélectionnée est invalide.';
    }

    if (daysAhead > maxDays) {
      if (memberType === 'GLOBAL') return 'Un membre global peut réserver maximum 3 semaines à l’avance.';
      if (memberType === 'SITE') return 'Un membre site peut réserver maximum 2 semaines à l’avance.';
      return 'Un membre libre peut réserver maximum 5 jours à l’avance.';
    }

    if (memberType === 'SITE') {
      const userSite = String(user.siteName || '').trim().toLowerCase();
      const targetSite = String(this.selectedSiteName() || this.selectedClubName() || '').trim().toLowerCase();

      if (userSite && targetSite && userSite !== targetSite) {
        return 'Un membre site ne peut réserver que sur son propre site.';
      }
    }

    if (this.isSameDay(this.selectedDate()) && this.selectedVisibility() === 'PRIVATE') {
      return 'Un match privé ne peut pas être créé le jour même.';
    }

    return null;
  }

  formatDisplayDate(date: string | undefined | null): string {
    if (!date) return '—';
    const [year, month, day] = date.split('-');
    if (!year || !month || !day) return date;
    return `${day}/${month}/${year}`;
  }

  getVisibilityLabel(): string {
    return this.selectedVisibility() === 'PUBLIC' ? 'Match public' : 'Match privé';
  }

  handleDateChange(value: string) {
    this.errorMessage.set('');
    this.selectedDate.set(value || '');
    this.selectedTime.set('');
    this.enforceVisibilityRules();
  }

  handleVisibilityChange(value: string) {
    const next = String(value || '').toUpperCase() === 'PUBLIC' ? 'PUBLIC' : 'PRIVATE';

    if (next === 'PRIVATE' && this.isSameDay(this.selectedDate())) {
      this.selectedVisibility.set('PUBLIC');
      this.errorMessage.set('Le match privé n’est pas autorisé pour une réservation le jour même.');
      return;
    }

    this.errorMessage.set('');
    this.selectedVisibility.set(next);
  }

  handleTimeChange(value: string) {
    this.errorMessage.set('');
    this.selectedTime.set(value || '');
  }

  continueToPayment() {
    this.errorMessage.set('');

    if (this.isClosed()) {
      this.errorMessage.set(
        this.closureReason()
          ? `Site fermé : ${this.closureReason()}`
          : 'Le site est fermé pour cette date.'
      );
      return;
    }

    const accessError = this.validateAccess();
    if (accessError) {
      this.errorMessage.set(accessError);
      return;
    }

    if (!this.selectedDate() || !this.selectedTime()) {
      this.errorMessage.set('Choisis une date et un créneau.');
      return;
    }

    if (!this.availableSlots().includes(this.selectedTime())) {
      this.errorMessage.set('Ce créneau n’est plus disponible pour ce terrain.');
      return;
    }

    if (!this.selectedClubId() || !this.selectedCourtId()) {
      this.errorMessage.set('Informations de terrain manquantes. Reviens au détail du terrain.');
      return;
    }

    this.router.navigate(['/payment'], {
      queryParams: {
        clubId: this.selectedClubId(),
        courtId: this.selectedCourtId(),

        clubName: this.selectedClubName(),
        courtName: this.selectedCourtName(),
        date: this.selectedDate(),
        time: this.selectedTime(),
        siteName: this.selectedSiteName(),
        total: this.totalPrice(),
        visibility: this.selectedVisibility(),

        mode: 'CREATE_MATCH',
        invitedMatricules: '',
        invitedEmails: '',
      },
    });
  }

  navigateBack() {
    this.router.navigate(['/terrain-detail', this.selectedClubId(), this.selectedCourtId()], {
      queryParams: {
        date: this.selectedDate(),
        time: this.selectedTime() || null,
      },
    });
  }
}

/**
 * petit helper pour avoir un effect sans tout réimporter autrement
 */
function signalEffect(fn: () => void) {
  fn();
}
