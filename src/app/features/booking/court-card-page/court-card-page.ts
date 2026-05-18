import { Component, computed, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ActivatedRoute, Router } from '@angular/router';
import { map } from 'rxjs/operators';
import { toSignal } from '@angular/core/rxjs-interop';
import { CourtService } from '../../../core/services/court.service';
import { ClubService } from '../../../core/services/club.service';
import { CourtListModel } from '../../../models/court.model';
import { ReservationService } from '../../../core/services/reservation-service';
import { SlotPolicyService } from '../../../core/services/slot-policy.service';
import { getTodayIso } from '../../../core/utils/date.utils';
import {
  MatchApiService,
  PublicMatchViewModel,
} from '../../../core/services/match-api.service';

@Component({
  selector: 'app-court-card-page',
  standalone: true,
  imports: [CommonModule],
  templateUrl: './court-card-page.html',
})
export class CourtCardPage {
  private courtService = inject(CourtService);
  private clubService = inject(ClubService);
  private reservationService = inject(ReservationService);
  private slotPolicyService = inject(SlotPolicyService);
  private matchApiService = inject(MatchApiService);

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

  club = computed(() => this.clubService.getClubById(this.clubId()));

  clubName = computed(() => this.club()?.name ?? '—');

  listCourt = computed<CourtListModel[]>(() =>
    this.courtService.getCourtsByClubId(this.clubId())
  );

  backendPublicMatches = toSignal(this.matchApiService.getPublicMatches(), {
    initialValue: [],
  });

  isClosed = computed(() => {
    const site = this.clubName();
    const date = this.selectedDate();
    if (!site || site === '—' || !date) return false;
    return this.slotPolicyService.isClosed(site, date);
  });

  closureReason = computed(() => {
    const site = this.clubName();
    const date = this.selectedDate();
    if (!site || site === '—' || !date) return null;
    return this.slotPolicyService.getClosureReason(site, date);
  });

  siteSlots = computed<string[]>(() => {
    const site = this.clubName();
    const date = this.selectedDate();
    if (!site || site === '—' || !date) return [];
    return this.slotPolicyService.getSlotsForSite(site, date);
  });

  effectiveSelectedTime = computed(() => {
    const selected = (this.selectedTime() || '').trim();
    const slots = this.siteSlots();

    if (selected && slots.includes(selected)) return selected;
    return slots[0] ?? '';
  });

  availableCourts = computed<CourtListModel[]>(() => {
    const club = (this.clubName() || '').trim();
    const date = (this.selectedDate() || '').trim();
    const time = (this.effectiveSelectedTime() || '').trim();

    if (!club || club === '—' || !time || this.isClosed()) return [];

    return this.listCourt().filter(court =>
      this.reservationService.isSlotAvailable(club, court.name, date, time)
    );
  });

  publicMatches = computed<PublicMatchViewModel[]>(() => {
    const club = (this.clubName() || '').trim().toLowerCase();
    const date = (this.selectedDate() || '').trim();

    if (!club || club === '—' || this.isClosed()) return [];

    return this.backendPublicMatches()
      .filter(match => match.visibility === 'PUBLIC')
      .filter(match => (match.players?.length ?? 0) < 4)
      .filter(match => {
        const matchClub = (match.clubName || match.siteName || '').trim().toLowerCase();
        return matchClub === club;
      })
      .filter(match => (match.date || '').trim() === date);
  });

  // Methode goToDetail: gere la navigation vers l ecran approprie.
  goToDetail(court: CourtListModel) {
    this.router.navigate(['/terrain', this.clubId(), 'court', court.id], {
      queryParams: {
        date: this.selectedDate(),
        time: this.effectiveSelectedTime(),
      },
    });
  }

  // Methode goToMatch: gere la navigation vers l ecran approprie.
  goToMatch(match: PublicMatchViewModel) {
    this.router.navigate(['/match', match.id]);
  }

  // Methode playersLabel: gere players label de ce bloc.
  playersLabel(match: PublicMatchViewModel): string {
    const count = match.players?.length ?? 0;
    return `${count}/4 joueurs`;
  }

  // Methode getClubImage: recupere les donnees necessaires a cette fonctionnalite.
  getClubImage(): string {
    const code = (this.club()?.code || '').toLowerCase();

    const images: Record<string, string> = {
      waterloo: '/assets/image/waterloo.png',
      uccle: '/assets/image/uccle.png',
      forest: '/assets/image/forest.png',
    };

    return images[code] || '/assets/image/forest.png';
  }

  // Methode goHome: gere la navigation vers l ecran approprie.
  goHome() {
    this.router.navigate(['/home']);
  }
}
