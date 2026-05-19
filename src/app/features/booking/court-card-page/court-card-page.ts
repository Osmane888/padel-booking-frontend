import { Component, computed, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ActivatedRoute, Router } from '@angular/router';
import { map, switchMap } from 'rxjs/operators';
import { combineLatest, of } from 'rxjs';
import { toSignal } from '@angular/core/rxjs-interop';
import { ClubService } from '../../../core/services/club.service';
import { CourtListModel } from '../../../models/court.model';
import { getTodayIso } from '../../../core/utils/date.utils';
import {
  AvailabilityApiService,
  PublicMatchAvailabilityDTO,
} from '../../../core/services/availability-api.service';

@Component({
  selector: 'app-court-card-page',
  standalone: true,
  imports: [CommonModule],
  templateUrl: './court-card-page.html',
})
export class CourtCardPage {
  private clubService = inject(ClubService);
  private availabilityApiService = inject(AvailabilityApiService);

  private route = inject(ActivatedRoute);
  private router = inject(Router);

  clubId = toSignal(
    this.route.paramMap.pipe(map(pm => Number(pm.get('id') ?? 0))),
    { initialValue: 0 }
  );

  selectedDate = toSignal(
    this.route.queryParamMap.pipe(map(q => (q.get('date') ?? getTodayIso()).trim())),
    { initialValue: getTodayIso() }
  );

  selectedTime = toSignal(
    this.route.queryParamMap.pipe(map(q => (q.get('time') ?? '').trim())),
    { initialValue: '' }
  );

  availability = toSignal(
    combineLatest([this.route.paramMap, this.route.queryParamMap]).pipe(
      map(([pm, qm]) => ({
        siteId: Number(pm.get('id') ?? 0),
        date: (qm.get('date') ?? getTodayIso()).trim(),
      })),
      switchMap(({ siteId, date }) => {
        if (!siteId || !date) {
          return of(null);
        }

        return this.availabilityApiService.getSiteAvailability(siteId, date);
      })
    ),
    { initialValue: null }
  );

  club = computed(() => this.clubService.getClubById(this.clubId()));

  clubName = computed(() => this.availability()?.siteName ?? this.club()?.name ?? '—');

  isClosed = computed(() => this.availability()?.closed ?? false);

  closureReason = computed(() => this.availability()?.closureReason ?? null);

  siteSlots = computed<string[]>(() => this.availability()?.slots.map(slot => slot.time) ?? []);

  effectiveSelectedTime = computed(() => {
    const selected = (this.selectedTime() || '').trim();
    const slots = this.siteSlots();

    if (selected && slots.includes(selected)) return selected;
    return slots[0] ?? '';
  });

  selectedSlotAvailability = computed(() => {
    const selected = this.effectiveSelectedTime();
    return this.availability()?.slots.find(slot => slot.time === selected) ?? null;
  });

  availableCourts = computed<CourtListModel[]>(() => {
    if (this.isClosed()) return [];

    const slot = this.selectedSlotAvailability();
    if (!slot) return [];

    return slot.availableCourts.map(court => ({
      id: court.id,
      name: court.name,
      type: String(court.type || '').toLowerCase().includes('out') ? 'outdoor' : 'indoor',
      status: 'libre',
      availableTimes: true,
    }));
  });

  publicMatches = computed<PublicMatchAvailabilityDTO[]>(() => {
    if (this.isClosed()) return [];
    return this.availability()?.publicMatches ?? [];
  });

  selectSlot(slot: string) {
    this.router.navigate([], {
      relativeTo: this.route,
      queryParams: {
        date: this.selectedDate(),
        time: slot,
      },
      queryParamsHandling: 'merge',
    });
  }

  goToDetail(court: CourtListModel) {
    this.router.navigate(['/terrain', this.clubId(), 'court', court.id], {
      queryParams: {
        date: this.selectedDate(),
        time: this.effectiveSelectedTime(),
      },
    });
  }

  goToMatch(match: PublicMatchAvailabilityDTO) {
    this.router.navigate(['/match', match.id]);
  }

  playersLabel(match: PublicMatchAvailabilityDTO): string {
    const occupied = Math.max(0, 4 - (match.remainingPlaces ?? 0));
    return `${occupied}/4 joueurs`;
  }

  formatMatchTime(startDatetime: string): string {
    if (!startDatetime) return '—';
    const [, time = ''] = startDatetime.split('T');
    return time.slice(0, 5) || '—';
  }

  getClubImage(): string {
    const code = (this.club()?.code || '').toLowerCase();

    const images: Record<string, string> = {
      waterloo: '/assets/image/waterloo.png',
      uccle: '/assets/image/uccle.png',
      forest: '/assets/image/forest.png',
    };

    return images[code] || '/assets/image/forest.png';
  }

  goHome() {
    this.router.navigate(['/home']);
  }
}
