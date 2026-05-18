import { Component, computed, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ActivatedRoute, Router } from '@angular/router';
import { map, switchMap } from 'rxjs/operators';
import { toSignal } from '@angular/core/rxjs-interop';
import { FormsModule } from '@angular/forms';
import { of } from 'rxjs';
import { MatchApiService, MatchApiResponse } from '../../../core/services/match-api.service';
import { UserService } from '../../../core/services/user-service';

type MatchDetailPlayer = {
  matricule: string;
  paid: boolean;
};

type MatchDetailViewModel = {
  id: string;
  clubName: string;
  siteName: string;
  courtName: string;
  organizerMatricule: string;
  organizerFullName: string;
  date: string;
  time: string;
  visibility: 'PUBLIC' | 'PRIVATE';
  status: string;
  total: number;       // prix par joueur
  totalPrice: number;  // prix total du match
  players: MatchDetailPlayer[];
  invitedEmails: string[];
};

@Component({
  selector: 'app-match-detail-page',
  standalone: true,
  imports: [CommonModule, FormsModule],
  templateUrl: './match-detail-page.html',
})
export class MatchDetailPage {
  private route = inject(ActivatedRoute);
  private router = inject(Router);
  private matchApiService = inject(MatchApiService);
  private userService = inject(UserService);


  currentUser = this.userService.currentUser;

  successMessage = signal('');
  errorMessage = signal('');

  inviteEmail1 = '';
  inviteEmail2 = '';
  inviteEmail3 = '';

  matchId = toSignal(
    this.route.paramMap.pipe(map(params => params.get('id') ?? '')),
    { initialValue: '' }
  );

  backendMatch = toSignal(
    this.route.paramMap.pipe(
      map(params => params.get('id')),
      switchMap(id => {
        if (!id) return of(null);
        return this.matchApiService.getMatchById(id);
      })
    ),
    { initialValue: null }
  );

  match = computed<MatchDetailViewModel | null>(() => {
    const raw = this.backendMatch();
    if (!raw) return null;
    return this.toDetailViewModel(raw);
  });

  outstandingDebt = computed(() => 0);

  participationInfoMessage = computed<string>(() => {
    const match = this.match();
    const user = this.currentUser();

    if (!match || !user) return '';

    const alreadyInMatch = match.players.some(player => player.matricule === user.matricule);
    if (alreadyInMatch) {
      return 'Tu participes déjà à ce match.';
    }

    return '';
  });

  // Methode navigateBack: gere la navigation vers l ecran approprie.
  navigateBack() {
    this.router.navigate(['/matches-publics']);
  }

  // Methode getPlayersLabel: construit la valeur attendue a partir des donnees disponibles.
  getPlayersLabel(): string {
    const count = this.match()?.players.length ?? 0;
    return `${count}/4 joueurs`;
  }

  // Methode getEmptySlots: construit la valeur attendue a partir des donnees disponibles.
  getEmptySlots(): number[] {
    const count = this.match()?.players.length ?? 0;
    const remaining = Math.max(0, 4 - count);
    return Array.from({ length: remaining }, (_, index) => index + 1);
  }

  // Methode getMatchTotal: recupere les donnees necessaires a cette fonctionnalite.
  getMatchTotal(): number {
    return Number((this.match()?.totalPrice ?? 0).toFixed(2));
  }

  // Methode getDisplayedAmountToPay: recupere les donnees necessaires a cette fonctionnalite.
  getDisplayedAmountToPay(): number {
    return Number((this.match()?.total ?? 0).toFixed(2));
  }

  // Methode isComplete: verifie une condition metier et renvoie le resultat attendu.
  isComplete(): boolean {
    return (this.match()?.players.length ?? 0) >= 4;
  }

  // Methode canJoinPublicMatch: verifie une condition metier et renvoie le resultat attendu.
  canJoinPublicMatch(): boolean {
    const match = this.match();
    const user = this.currentUser();

    if (!match || !user) return false;
    if (match.visibility !== 'PUBLIC') return false;
    if (this.isComplete()) return false;

    return !match.players.some(player => player.matricule === user.matricule);
  }

  // Methode canPayPrivateSeat: verifie une condition metier et renvoie le resultat attendu.
  canPayPrivateSeat(): boolean {
    return false;
  }

  // Methode canInvitePlayers: verifie une condition metier et renvoie le resultat attendu.
  canInvitePlayers(): boolean {
    return false;
  }

  // Methode joinPublicMatch: gere une action metier de ce bloc.
  joinPublicMatch() {
    const match = this.match();
    const user = this.currentUser();

    if (!match || !user) {
      this.errorMessage.set('Utilisateur ou match introuvable.');
      this.successMessage.set('');
      return;
    }

    this.matchApiService.joinPublicMatch(match.id, user.matricule).subscribe(response => {
      if (!response) {
        this.errorMessage.set('Impossible de rejoindre ce match pour le moment.');
        this.successMessage.set('');
        return;
      }

      this.router.navigate(['/payment'], {
        queryParams: {
          clubName: match.clubName,
          courtName: match.courtName,
          siteName: match.siteName,
          date: match.date,
          time: match.time,
          total: response.amount,
          visibility: match.visibility,
          mode: 'JOIN_PUBLIC',
          matchId: response.matchId,
          matchParticipantId: response.matchParticipantId,
        },
      });
    });
  }

  // Methode payPrivateInvitationSeat: gere une action metier de ce bloc.
  payPrivateInvitationSeat() {
    this.errorMessage.set('Le paiement backend sera branché à l’étape suivante.');
    this.successMessage.set('');
  }

  // Methode sendMatchInvitations: gere une action metier de ce bloc.
  sendMatchInvitations() {
    this.errorMessage.set('Les invitations backend seront branchées à l’étape suivante.');
    this.successMessage.set('');
  }

  // Methode formatDisplayDate: construit la valeur attendue a partir des donnees disponibles.
  formatDisplayDate(date: string | undefined | null): string {
    if (!date) return '—';
    const [year, month, day] = date.split('-');
    if (!year || !month || !day) return date;
    return `${day}/${month}/${year}`;
  }

  private toDetailViewModel(match: MatchApiResponse): MatchDetailViewModel {
    const { date, time } = this.extractDateAndTime(match.startDatetime);
    const totalPrice = Number(match.totalPrice ?? 0);
    const perPlayer = Number((totalPrice / 4).toFixed(2));

    return {
      id: String(match.id),
      clubName: match.siteName || '—',
      siteName: match.siteName || '—',
      courtName: match.courtName || '—',
      organizerMatricule: match.organizerMatricule || '—',
      organizerFullName: match.organizerFullName || '—',
      date,
      time,
      visibility: (match.visibility as 'PUBLIC' | 'PRIVATE') ?? 'PUBLIC',
      status: match.status || '',
      total: perPlayer,
      totalPrice,
      players: [
        {
          matricule: match.organizerMatricule || '—',
          paid: true,
        },
      ],
      invitedEmails: [],
    };
  }

  private extractDateAndTime(isoDateTime: string | null | undefined): { date: string; time: string } {
    if (!isoDateTime) {
      return { date: '', time: '' };
    }

    const [datePart, timePart = ''] = isoDateTime.split('T');

    return {
      date: datePart ?? '',
      time: timePart.slice(0, 5),
    };
  }
}
