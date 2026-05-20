import { Component, computed, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Router } from '@angular/router';
import { UserService } from '../../../core/services/user-service';
import {
  MyReservationsApiService,
  MyReservationViewModel,
} from '../../../core/services/my-reservations-api.service';
import { getPlayersLabel, isMatchPast } from '../../../core/utils/match.utils';
import { EmptyState } from '../../../shared/components/empty-state/empty-state';
import { PageHeader } from '../../../shared/components/page-header/page-header';

type ReservationTab = 'ALL' | 'UPCOMING' | 'PAST' | 'CANCELED';
type ReservationSort = 'RECENT' | 'OLD';
type ReservationFilter =
  | 'ALL'
  | 'PUBLIC'
  | 'PRIVATE'
  | 'CLUB_COURT_24_ARENA'
  | 'CLUB_PADEL_FACTORY'
  | 'CLUB_PLAYZONE_PADEL'
  | 'COURT_COURT_1'
  | 'COURT_COURT_2'
  | 'COURT_COURT_3'
  | 'COURT_COURT_4'
  | 'COURT_COURT_5'
  | 'COURT_COURT_6'
  | 'COURT_COURT_7'
  | 'COURT_COURT_8'
  | 'COURT_COURT_9'
  | 'COURT_COURT_10'
  | 'COURT_COURT_11'
  | 'COURT_COURT_12'
  | 'COURT_COURT_13';

@Component({
  selector: 'app-my-reservations-page',
  standalone: true,
  imports: [CommonModule, FormsModule, EmptyState, PageHeader],
  templateUrl: './my-reservations-page.html',
})
export class MyReservationsPage {
  private myReservationsApiService = inject(MyReservationsApiService);
  private userService = inject(UserService);
  private router = inject(Router);

  currentUser = this.userService.currentUser;

  selectedTab = signal<ReservationTab>('ALL');
  searchQuery = signal('');
  selectedSort = signal<ReservationSort>('RECENT');
  selectedFilter = signal<ReservationFilter>('ALL');

  errorMessage = signal('');
  successMessage = signal('');
  loading = signal(false);
  actionLoadingId = signal<number | null>(null);

  isInviteModalOpen = signal(false);
  selectedReservationId = signal<number | null>(null);

  inviteEmail1 = '';
  inviteEmail2 = '';
  inviteEmail3 = '';

  rawReservations = signal<MyReservationViewModel[]>([]);

  reservations = computed<MyReservationViewModel[]>(() => {
    let items = [...this.rawReservations()];

    const tab = this.selectedTab();
    if (tab === 'CANCELED') {
      items = items.filter(item => item.status === 'CANCELED');
    }
    if (tab === 'UPCOMING') {
      items = items.filter(item => item.status === 'CONFIRMED' && !this.isReservationPast(item));
    }
    if (tab === 'PAST') {
      items = items.filter(item => item.status === 'CONFIRMED' && this.isReservationPast(item));
    }

    const filter = this.selectedFilter();

    if (filter === 'PUBLIC') {
      items = items.filter(item => item.visibility === 'PUBLIC');
    }

    if (filter === 'PRIVATE') {
      items = items.filter(item => item.visibility === 'PRIVATE');
    }

    if (filter.startsWith('CLUB_')) {
      const clubLabel = filter.replace('CLUB_', '').replaceAll('_', ' ').trim().toLowerCase();
      items = items.filter(item => String(item.clubName || '').trim().toLowerCase() === clubLabel);
    }

    if (filter.startsWith('COURT_')) {
      const courtLabel = filter.replace('COURT_', '').replaceAll('_', ' ').trim().toLowerCase();
      items = items.filter(item => String(item.courtName || '').trim().toLowerCase() === courtLabel);
    }

    const query = this.searchQuery().trim().toLowerCase();
    if (query) {
      items = items.filter(item =>
        `${item.clubName} ${item.courtName} ${item.time} ${item.date ?? ''} ${item.visibility ?? ''}`
          .toLowerCase()
          .includes(query)
      );
    }

    const sort = this.selectedSort();
    if (sort === 'RECENT') {
      items = [...items].sort((a, b) => (b.createdAt > a.createdAt ? 1 : -1));
    }
    if (sort === 'OLD') {
      items = [...items].sort((a, b) => (a.createdAt > b.createdAt ? 1 : -1));
    }

    return items;
  });

  nextReservation = computed<MyReservationViewModel | null>(() => {
    const upcoming = this.rawReservations()
      .filter(item => item.status === 'CONFIRMED' && !this.isReservationPast(item))
      .sort((a, b) => (a.date + a.time > b.date + b.time ? 1 : -1));

    return upcoming.length ? upcoming[0] : null;
  });

  hasResults = computed(() => this.reservations().length > 0);

  constructor() {
    this.loadReservations();
  }

  loadReservations() {
    const user = this.currentUser();
    if (!user?.matricule) {
      this.rawReservations.set([]);
      return;
    }

    this.loading.set(true);
    this.errorMessage.set('');
    this.successMessage.set('');

    this.myReservationsApiService.getMyReservations(user.matricule).subscribe(results => {
      this.rawReservations.set(results);
      this.loading.set(false);
    });
  }

  setSelectedTab(tab: ReservationTab) {
    this.selectedTab.set(tab);
  }

  handleSearchInput(event: Event) {
    this.searchQuery.set((event.target as HTMLInputElement).value ?? '');
  }

  handleSortChange(event: Event) {
    this.selectedSort.set((event.target as HTMLSelectElement).value as ReservationSort);
  }

  handleFilterChange(event: Event) {
    this.selectedFilter.set((event.target as HTMLSelectElement).value as ReservationFilter);
  }

  resetFilters() {
    this.searchQuery.set('');
    this.selectedSort.set('RECENT');
    this.selectedFilter.set('ALL');
    this.selectedTab.set('ALL');
  }

  canCancel(reservation: MyReservationViewModel): boolean {
    return reservation.status === 'CONFIRMED' && !this.isReservationPast(reservation);
  }

  cancelReservation(reservationId: string) {
    const reservation = this.rawReservations().find(item => item.id === reservationId);
    const user = this.currentUser();

    if (!reservation?.backendMatchId) {
      this.errorMessage.set('Réservation introuvable.');
      this.successMessage.set('');
      return;
    }

    if (!user?.matricule) {
      this.errorMessage.set('Utilisateur introuvable.');
      this.successMessage.set('');
      return;
    }

    if (!this.canCancel(reservation)) {
      this.errorMessage.set('Cette réservation ne peut plus être annulée.');
      this.successMessage.set('');
      return;
    }

    this.errorMessage.set('');
    this.successMessage.set('');
    this.actionLoadingId.set(reservation.backendMatchId);

    this.myReservationsApiService
      .cancelReservation(reservation.backendMatchId, user.matricule)
      .subscribe(result => {
        this.actionLoadingId.set(null);

        if (!result) {
          this.errorMessage.set('Impossible d’annuler cette réservation pour le moment.');
          return;
        }

        this.rawReservations.update(items =>
          items.map(item =>
            item.backendMatchId === reservation.backendMatchId ? result : item
          )
        );

        this.successMessage.set('Réservation annulée.');
      });
  }

  downloadQrCode(_id: string) {
    alert('QR demo (à brancher backend plus tard).');
  }

  exportPdf() {
    alert('Export PDF demo (à faire plus tard).');
  }

  navigateToHome() {
    this.router.navigate(['/home']);
  }

  navigateToMatchDetail(reservation: MyReservationViewModel) {
    if (!reservation.backendMatchId) {
      this.errorMessage.set('Détail backend indisponible pour ce match.');
      return;
    }

    this.router.navigate(['/match', reservation.backendMatchId]);
  }

  navigateToNewReservation(reservation: MyReservationViewModel) {
    this.router.navigate(['/home'], {
      queryParams: { clubName: reservation.clubName },
    });
  }

  isOrganizer(reservation: MyReservationViewModel): boolean {
    const user = this.currentUser();
    if (!user) return false;

    return (reservation.organizerMatricule || '').trim() === (user.matricule || '').trim();
  }

  canInvitePlayers(reservation: MyReservationViewModel): boolean {
    return reservation.status === 'CONFIRMED'
      && reservation.visibility === 'PRIVATE'
      && this.isOrganizer(reservation);
  }

  openInviteModal(reservation: MyReservationViewModel) {
    this.errorMessage.set('');
    this.successMessage.set('');
    this.selectedReservationId.set(reservation.backendMatchId);
    this.inviteEmail1 = '';
    this.inviteEmail2 = '';
    this.inviteEmail3 = '';
    this.isInviteModalOpen.set(true);
  }

  closeInviteModal() {
    this.isInviteModalOpen.set(false);
  }

  sendMatchInvitations() {
    this.errorMessage.set('');
    this.successMessage.set('');

    const matchId = this.selectedReservationId();
    const currentUser = this.currentUser();

    if (!matchId) {
      this.errorMessage.set('Match introuvable.');
      return;
    }

    if (!currentUser?.matricule) {
      this.errorMessage.set('Utilisateur introuvable.');
      return;
    }

    const emails = [this.inviteEmail1, this.inviteEmail2, this.inviteEmail3]
      .map(value => String(value || '').trim().toLowerCase())
      .filter(Boolean);

    if (!emails.length) {
      this.errorMessage.set('Ajoute au moins un email.');
      return;
    }

    const invalidEmail = emails.find(email => !this.isValidEmail(email));
    if (invalidEmail) {
      this.errorMessage.set(`Format email invalide : ${invalidEmail}`);
      return;
    }

    const duplicates = new Set<string>();
    for (const email of emails) {
      if (duplicates.has(email)) {
        this.errorMessage.set(`Email en double : ${email}`);
        return;
      }
      duplicates.add(email);
    }

    this.myReservationsApiService
      .sendPrivateInvitations(matchId, currentUser.matricule, emails)
      .subscribe(ok => {
        if (!ok) {
          this.errorMessage.set('Erreur lors de l’envoi des invitations.');
          return;
        }

        this.successMessage.set('Invitations envoyées.');
        this.isInviteModalOpen.set(false);
        this.inviteEmail1 = '';
        this.inviteEmail2 = '';
        this.inviteEmail3 = '';
      });
  }

  private isValidEmail(email: string): boolean {
    return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
  }

  getPlayersLabel(reservation: MyReservationViewModel): string {
    return getPlayersLabel(reservation.playersCount ?? 0);
  }

  getVisibilityLabel(reservation: MyReservationViewModel): string {
    return reservation.visibility === 'PRIVATE' ? 'Privé' : 'Public';
  }

  formatDisplayDate(date: string | undefined | null): string {
    if (!date) return '—';
    const [year, month, day] = date.split('-');
    if (!year || !month || !day) return date;
    return `${day}/${month}/${year}`;
  }

  getAmountPerPlayer(reservation: MyReservationViewModel): number {
    return Number((reservation.total || 0).toFixed(2));
  }

  isReservationPast(reservation: MyReservationViewModel): boolean {
    return isMatchPast(reservation.date, reservation.time);
  }
}
