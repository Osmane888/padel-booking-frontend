import { Component, computed, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ActivatedRoute, Router } from '@angular/router';
import { map, switchMap } from 'rxjs/operators';
import { toObservable, toSignal } from '@angular/core/rxjs-interop';
import { FormsModule } from '@angular/forms';
import { combineLatest, of } from 'rxjs';
import {
  MatchApiService,
  MatchDetailResponseDTO,
} from '../../../core/services/match-api.service';
import { UserService } from '../../../core/services/user-service';
import { PrivateInvitationApiService } from '../../../core/services/private-invitation-api.service';

type MatchDetailPlayer = {
  matchParticipantId: number | null;
  matricule: string;
  paid: boolean;
  status: string | null;
  amountDue: number;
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
  total: number;
  totalPrice: number;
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
  private privateInvitationApiService = inject(PrivateInvitationApiService);

  currentUser = this.userService.currentUser;

  successMessage = signal('');
  errorMessage = signal('');

  sendingInvitations = signal(false);
  acceptingPrivateSeat = signal(false);

  inviteEmail1 = '';
  inviteEmail2 = '';
  inviteEmail3 = '';

  refreshTrigger = signal(0);

  matchId = toSignal(
    this.route.paramMap.pipe(map(params => params.get('id') ?? '')),
    { initialValue: '' }
  );

  backendMatchDetail = toSignal(
    combineLatest([
      this.route.paramMap.pipe(map(params => params.get('id'))),
      toObservable(this.refreshTrigger),
    ]).pipe(
      switchMap(([id]) => {
        if (!id) return of(null);
        return this.matchApiService.getMatchDetailById(id);
      })
    ),
    { initialValue: null }
  );

  match = computed<MatchDetailViewModel | null>(() => {
    const raw = this.backendMatchDetail();
    if (!raw) return null;
    return this.toDetailViewModel(raw);
  });

  displayInvitedEmails = computed(() => this.match()?.invitedEmails ?? []);

  outstandingDebt = computed(() => 0);

  currentParticipant = computed<MatchDetailPlayer | null>(() => {
    const user = this.currentUser();
    const match = this.match();

    if (!user || !match) return null;

    return match.players.find(player => player.matricule === user.matricule) ?? null;
  });

  participationInfoMessage = computed<string>(() => {
    const match = this.match();
    const user = this.currentUser();
    const participant = this.currentParticipant();

    if (!match || !user) return '';

    if (match.organizerMatricule === user.matricule) {
      return '';
    }

    if (!participant) {
      return '';
    }

    if (participant.paid) {
      return 'Tu participes déjà à ce match.';
    }

    if (participant.status === 'PENDING_PAYMENT') {
      return 'Ta place est réservée. Il reste le paiement à finaliser.';
    }

    return '';
  });

  navigateBack() {
    this.router.navigate(['/matches-publics']);
  }

  getPlayersLabel(): string {
    const count = this.match()?.players.length ?? 0;
    return `${count}/4 joueurs`;
  }

  getEmptySlots(): number[] {
    const count = this.match()?.players.length ?? 0;
    const remaining = Math.max(0, 4 - count);
    return Array.from({ length: remaining }, (_, index) => index + 1);
  }

  getMatchTotal(): number {
    return Number((this.match()?.totalPrice ?? 0).toFixed(2));
  }

  getDisplayedAmountToPay(): number {
    const participant = this.currentParticipant();

    if (participant && participant.amountDue > 0) {
      return Number(participant.amountDue.toFixed(2));
    }

    return Number((this.match()?.total ?? 0).toFixed(2));
  }

  isComplete(): boolean {
    return (this.match()?.players.length ?? 0) >= 4;
  }

  canJoinPublicMatch(): boolean {
    const match = this.match();
    const user = this.currentUser();

    if (!match || !user) return false;
    if (match.visibility !== 'PUBLIC') return false;
    if (this.isComplete()) return false;

    return !match.players.some(player => player.matricule === user.matricule);
  }

  canPayPrivateSeat(): boolean {
    const match = this.match();
    const user = this.currentUser();
    const participant = this.currentParticipant();

    if (!match || !user) return false;
    if (match.visibility !== 'PRIVATE') return false;
    if (match.organizerMatricule === user.matricule) return false;
    if (!participant) return false;

    return !participant.paid;
  }

  canInvitePlayers(): boolean {
    const match = this.match();
    const user = this.currentUser();

    if (!match || !user) return false;
    if (match.visibility !== 'PRIVATE') return false;
    if (match.organizerMatricule !== user.matricule) return false;

    return !this.isComplete();
  }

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
          organizerMatricule: match.organizerMatricule,
        },
      });
    });
  }

  payPrivateInvitationSeat() {
    const match = this.match();
    const user = this.currentUser();
    const participant = this.currentParticipant();

    this.errorMessage.set('');
    this.successMessage.set('');

    if (!match || !user) {
      this.errorMessage.set('Utilisateur ou match introuvable.');
      return;
    }

    if (!participant) {
      this.errorMessage.set('Participation introuvable pour cette invitation.');
      return;
    }

    if (
      participant.matchParticipantId &&
      participant.status === 'PENDING_PAYMENT'
    ) {
      this.router.navigate(['/payment'], {
        queryParams: {
          clubName: match.clubName,
          courtName: match.courtName,
          siteName: match.siteName,
          date: match.date,
          time: match.time,
          total: participant.amountDue,
          visibility: match.visibility,
          mode: 'JOIN_PRIVATE_INVITE',
          matchId: match.id,
          matchParticipantId: participant.matchParticipantId,
          organizerMatricule: match.organizerMatricule,
        },
      });
      return;
    }

    this.acceptingPrivateSeat.set(true);

    this.privateInvitationApiService.acceptInvitation(Number(match.id), user.matricule).subscribe(result => {
      this.acceptingPrivateSeat.set(false);

      if (!result) {
        this.errorMessage.set('Impossible d’accepter l’invitation pour le moment.');
        return;
      }

      this.router.navigate(['/payment'], {
        queryParams: {
          clubName: match.clubName,
          courtName: match.courtName,
          siteName: match.siteName,
          date: match.date,
          time: match.time,
          total: result.amount,
          visibility: match.visibility,
          mode: 'JOIN_PRIVATE_INVITE',
          matchId: result.matchId,
          matchParticipantId: result.matchParticipantId,
          organizerMatricule: match.organizerMatricule,
        },
      });
    });
  }

  sendMatchInvitations() {
    const match = this.match();
    const user = this.currentUser();

    this.errorMessage.set('');
    this.successMessage.set('');

    if (!match || !user) {
      this.errorMessage.set('Utilisateur ou match introuvable.');
      return;
    }

    const emails = this.getInvitationEmails();

    if (!emails.length) {
      this.errorMessage.set('Ajoute au moins une adresse email.');
      return;
    }

    this.sendingInvitations.set(true);

    this.privateInvitationApiService.sendInvitations(Number(match.id), user.matricule, emails).subscribe(result => {
      this.sendingInvitations.set(false);

      if (!result) {
        this.errorMessage.set('Impossible d’envoyer les invitations.');
        return;
      }

      this.inviteEmail1 = '';
      this.inviteEmail2 = '';
      this.inviteEmail3 = '';

      this.successMessage.set(`${result.invitationsCreated} invitation(s) envoyée(s).`);
      this.refreshTrigger.update(value => value + 1);
    });
  }

  formatDisplayDate(date: string | undefined | null): string {
    if (!date) return '—';
    const [year, month, day] = date.split('-');
    if (!year || !month || !day) return date;
    return `${day}/${month}/${year}`;
  }

  private getInvitationEmails(): string[] {
    return [...new Set(
      [this.inviteEmail1, this.inviteEmail2, this.inviteEmail3]
        .map(value => String(value || '').trim().toLowerCase())
        .filter(Boolean)
    )];
  }

  private toDetailViewModel(match: MatchDetailResponseDTO): MatchDetailViewModel {
    const { date, time } = this.extractDateAndTime(match.startDatetime);
    const totalPrice = Number(match.totalPrice ?? 0);
    const perPlayer = Number((totalPrice / 4).toFixed(2));

    const players: MatchDetailPlayer[] = [
      {
        matchParticipantId: null,
        matricule: match.organizerMatricule || '—',
        paid: true,
        status: 'CONFIRMED',
        amountDue: 0,
      },
      ...(match.participants || []).map(participant => ({
        matchParticipantId: participant.matchParticipantId ?? null,
        matricule: participant.matricule || '—',
        paid: Boolean(participant.paid),
        status: participant.status ?? null,
        amountDue: Number(participant.amountDue ?? 0),
      })),
    ];

    const uniquePlayers = players.filter((player, index, all) =>
      all.findIndex(other => other.matricule === player.matricule) === index
    );

    return {
      id: String(match.id),
      clubName: match.siteName || '—',
      siteName: match.siteName || '—',
      courtName: match.courtName || '—',
      organizerMatricule: match.organizerMatricule || '—',
      organizerFullName: match.organizerFullName || '—',
      date,
      time,
      visibility: String(match.visibility || 'PUBLIC').toUpperCase() === 'PRIVATE' ? 'PRIVATE' : 'PUBLIC',
      status: match.status || '',
      total: perPlayer,
      totalPrice,
      players: uniquePlayers.slice(0, 4),
      invitedEmails: (match.invitedEmails || [])
        .map(email => String(email || '').trim().toLowerCase())
        .filter(Boolean),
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
