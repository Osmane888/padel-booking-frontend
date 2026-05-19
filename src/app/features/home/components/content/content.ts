import { Component, computed, effect, inject, signal } from '@angular/core';
import { Router } from '@angular/router';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ClubService } from '../../../../core/services/club.service';
import { Club } from '../../../../models/club.model';
import { ReservationService } from '../../../../core/services/reservation-service';
import { UserService } from '../../../../core/services/user-service';
import {
  AvailabilityApiService,
  SiteAvailabilityResponseDTO,
} from '../../../../core/services/availability-api.service';
import {
  MatchApiService,
  PublicMatchViewModel,
} from '../../../../core/services/match-api.service';
import { toSignal } from '@angular/core/rxjs-interop';
import { getTodayIso } from '../../../../core/utils/date.utils';
import { SiteDatePickerComponent } from '../../../../shared/components/site-date-picker/site-date-picker';

@Component({
  selector: 'app-content',
  standalone: true,
  imports: [CommonModule, FormsModule, SiteDatePickerComponent],
  templateUrl: './content.html',
})
export class Content {
  private router = inject(Router);
  private clubService = inject(ClubService);
  private reservationService = inject(ReservationService);
  private userService = inject(UserService);
  private availabilityApiService = inject(AvailabilityApiService);
  private matchApiService = inject(MatchApiService);

  currentUser = this.userService.currentUser;
  errorMessage = signal('');

  selectedClubId = signal('');
  selectedDate = signal(getTodayIso());
  selectedTime = signal('');

  minDate = getTodayIso();

  clubList = computed<Club[]>(() => this.clubService.getClubs());

  backendPublicMatches = toSignal(this.matchApiService.getPublicMatches(), {
    initialValue: [],
  });

  visibleClubList = computed<Club[]>(() => {
    const clubs = this.clubList();
    const user = this.currentUser();

    if (!user) return clubs;

    const memberType = this.userService.getMemberTypeFromMatricule(user.matricule);
    if (memberType !== 'SITE') return clubs;

    const userSite = String(user.siteName || '').trim().toLowerCase();
    if (!userSite) return clubs;

    return clubs.filter(club =>
      String(club.name || '').trim().toLowerCase() === userSite
    );
  });

  private availabilityByKey = signal<Record<string, SiteAvailabilityResponseDTO | null>>({});
  private loadingKeys = new Set<string>();

  constructor() {
    effect(() => {
      const date = this.selectedDate();
      const clubs = this.visibleClubList();

      clubs.forEach(club => {
        this.ensureAvailabilityLoaded(club.id, date);
      });
    });

    effect(() => {
      const visibleClubs = this.visibleClubList();
      const selectedClubId = this.selectedClubId();

      if (!selectedClubId) return;

      const exists = visibleClubs.some(club => String(club.id) === selectedClubId);
      if (!exists) {
        this.selectedClubId.set('');
        this.selectedTime.set('');
      }
    });

    effect(() => {
      const times = this.getAvailableTimesForSelectedClub();
      const selected = this.selectedTime();

      if (!times.length) {
        if (selected) {
          this.selectedTime.set('');
        }
        return;
      }

      if (!selected || !times.includes(selected)) {
        this.selectedTime.set(times[0]);
      }
    });
  }

  private buildAvailabilityKey(clubId: number, date: string): string {
    return `${clubId}_${date}`;
  }

  private ensureAvailabilityLoaded(clubId: number, date: string): void {
    if (!clubId || !date) return;

    const key = this.buildAvailabilityKey(clubId, date);
    const current = this.availabilityByKey();

    if (key in current) return;
    if (this.loadingKeys.has(key)) return;

    this.loadingKeys.add(key);

    this.availabilityApiService.getSiteAvailability(clubId, date).subscribe({
      next: (availability) => {
        this.availabilityByKey.update(state => ({
          ...state,
          [key]: availability,
        }));
        this.loadingKeys.delete(key);
      },
      error: (error) => {
        console.error(`Erreur chargement disponibilité home ${clubId}/${date}`, error);
        this.availabilityByKey.update(state => ({
          ...state,
          [key]: null,
        }));
        this.loadingKeys.delete(key);
      },
    });
  }

  private getAvailabilityFor(clubId: number, date: string): SiteAvailabilityResponseDTO | null {
    if (!clubId || !date) return null;
    const key = this.buildAvailabilityKey(clubId, date);
    return this.availabilityByKey()[key] ?? null;
  }

  private getAvailableTimesForSelectedClub(): string[] {
    const clubId = Number(this.selectedClubId());
    const date = this.selectedDate();

    if (!clubId || !date) return [];

    const availability = this.getAvailabilityFor(clubId, date);
    if (!availability || availability.closed) return [];

    return availability.slots
      .filter(slot => slot.availableCourtsCount > 0)
      .map(slot => slot.time);
  }

  getAvailableTimes(): string[] {
    return this.getAvailableTimesForSelectedClub();
  }

  handleSiteChange(value: string) {
    this.errorMessage.set('');
    this.selectedClubId.set(value || '');
  }

  handleDateChange(value: string) {
    this.errorMessage.set('');
    this.selectedDate.set(value || getTodayIso());
  }

  handleTimeChange(value: string) {
    this.errorMessage.set('');
    this.selectedTime.set(value || '');
  }

  navigateToCourtList() {
    this.errorMessage.set('');

    const user = this.currentUser();
    const clubId = Number(this.selectedClubId());
    const date = this.selectedDate();
    const time = this.selectedTime();

    if (!clubId) {
      this.errorMessage.set('Sélectionne un club.');
      return;
    }

    if (!date) {
      this.errorMessage.set('Sélectionne une date.');
      return;
    }

    const club = this.visibleClubList().find(item => item.id === clubId);
    if (!club) {
      this.errorMessage.set('Club introuvable.');
      return;
    }

    const availability = this.getAvailabilityFor(clubId, date);
    if (availability?.closed) {
      this.errorMessage.set(
        availability.closureReason
          ? `Site fermé : ${availability.closureReason}`
          : 'Le site est fermé pour cette date.'
      );
      return;
    }

    if (user) {
      const result = this.reservationService.canUserReserveClub({
        matricule: user.matricule,
        userSiteName: user.siteName,
        clubName: club.name,
        reservationDate: date,
      });

      if (!result.allowed) {
        this.errorMessage.set(result.message);
        return;
      }
    }

    if (!time) {
      this.errorMessage.set('Aucun créneau disponible pour ce club à cette date.');
      return;
    }

    this.router.navigate(['/terrain', clubId], {
      queryParams: {
        date,
        time,
      },
    });
  }

  navigateToMatch(matchId: string) {
    this.router.navigate(['/match', matchId]);
  }

  previewClubs = computed(() => {
    const clubs = this.visibleClubList();
    const date = this.selectedDate();

    return clubs.map(club => {
      const availability = this.getAvailabilityFor(club.id, date);

      const slots = availability?.closed
        ? []
        : (availability?.slots ?? [])
          .filter(slot => slot.availableCourtsCount > 0)
          .map(slot => slot.time)
          .slice(0, 3);

      const availableCourtIds = new Set<number>(
        (availability?.slots ?? []).flatMap(slot =>
          slot.availableCourts.map(court => court.id)
        )
      );

      return {
        id: club.id,
        name: club.name,
        city: club.location,
        type: club.type === 'indoor' ? 'Indoor' : 'Outdoor',
        price: club.price,
        availableCourtsCount: availableCourtIds.size,
        slots,
        closed: availability?.closed ?? false,
        closureReason: availability?.closureReason ?? null,
      };
    });
  });

  previewPublicMatches = computed<PublicMatchViewModel[]>(() => {
    const user = this.currentUser();
    const visibleClubNames = new Set(
      this.visibleClubList().map(club => String(club.name || '').trim().toLowerCase())
    );

    let matches = this.backendPublicMatches()
      .filter(match => match.visibility === 'PUBLIC')
      .filter(match => (match.players?.length ?? 0) < 4)
      .filter(match => {
        const matchClub = String(match.clubName || match.siteName || '').trim().toLowerCase();
        return visibleClubNames.has(matchClub);
      });

    if (user) {
      const memberType = this.userService.getMemberTypeFromMatricule(user.matricule);
      const userSite = String(user.siteName || '').trim().toLowerCase();

      if (memberType === 'SITE' && userSite) {
        matches = matches.filter(
          match => String(match.clubName || match.siteName || '').trim().toLowerCase() === userSite
        );
      }
    }

    matches = [...matches].sort((a, b) => {
      const aValue = `${a.date ?? ''}T${a.time ?? ''}`;
      const bValue = `${b.date ?? ''}T${b.time ?? ''}`;
      return aValue.localeCompare(bValue);
    });

    return matches.slice(0, 2);
  });

  getPlayersLabel(match: PublicMatchViewModel): string {
    const count = match.players?.length ?? 0;
    return `${count}/4 joueurs`;
  }

  getRemainingPlaces(match: PublicMatchViewModel): number {
    return Math.max(0, 4 - (match.players?.length ?? 0));
  }

  getAmountPerPlayer(match: PublicMatchViewModel): number {
    return Number((match.total || 0).toFixed(2));
  }

  reservePreview(clubId: number) {
    this.errorMessage.set('');

    const currentUser = this.currentUser();
    const club = this.visibleClubList().find(item => item.id === clubId);

    if (!club) return;

    if (currentUser) {
      const result = this.reservationService.canUserReserveClub({
        matricule: currentUser.matricule,
        userSiteName: currentUser.siteName,
        clubName: club.name,
        reservationDate: this.selectedDate(),
      });

      if (!result.allowed) {
        this.errorMessage.set(result.message);
        return;
      }
    }

    const availability = this.getAvailabilityFor(clubId, this.selectedDate());

    if (availability?.closed) {
      this.errorMessage.set(
        availability.closureReason
          ? `Site fermé : ${availability.closureReason}`
          : 'Le site est fermé pour cette date.'
      );
      return;
    }

    const firstAvailableSlot = availability?.slots.find(slot => slot.availableCourtsCount > 0)?.time ?? '';

    if (!firstAvailableSlot) {
      this.errorMessage.set('Aucun créneau disponible pour ce club à cette date.');
      return;
    }

    this.router.navigate(['/terrain', clubId], {
      queryParams: {
        date: this.selectedDate(),
        time: firstAvailableSlot,
      },
    });
  }

  canReserveClub(clubId: number): boolean {
    const currentUser = this.currentUser();
    const club = this.visibleClubList().find(item => item.id === clubId);

    if (!club) return false;
    if (!currentUser) return true;

    const result = this.reservationService.canUserReserveClub({
      matricule: currentUser.matricule,
      userSiteName: currentUser.siteName,
      clubName: club.name,
      reservationDate: this.selectedDate(),
    });

    return result.allowed;
  }
}
